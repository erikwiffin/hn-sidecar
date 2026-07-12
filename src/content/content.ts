// Content script for news.ycombinator.com. Injects a follow/unfollow toggle
// onto each story and comment. HN is server-rendered multipage, so this runs
// fresh on every page load — no MutationObserver needed.

import type {
  FollowMeta,
  QueryFollowedRequest,
  QueryFollowedResponse,
  ToggleFollowRequest,
  ToggleFollowResponse,
} from '../messages';

(function () {
  const w = window as Window & { __hnSidecarInjected?: boolean };
  if (w.__hnSidecarInjected) return;
  w.__hnSidecarInjected = true;

  interface Target {
    id: string;
    meta: FollowMeta;
    link: HTMLAnchorElement;
  }

  const CLASS = 'hnsc-follow';

  function idFromRow(row: HTMLElement): string | null {
    if (row.id && /^\d+$/.test(row.id)) return row.id;
    const up = row.querySelector<HTMLAnchorElement>('a[id^="up_"]');
    if (up) {
      const m = up.id.match(/^up_(\d+)$/);
      if (m) return m[1];
    }
    return null;
  }

  function text(el: Element | null | undefined, max = 140): string {
    const t = (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

  function makeLink(): HTMLAnchorElement {
    const a = document.createElement('a');
    a.className = CLASS;
    a.href = '#';
    a.textContent = '…';
    a.style.cursor = 'pointer';
    return a;
  }

  /** Append " | <link>" into an existing separated line (subtext / comhead). */
  function appendToLine(line: Element, link: HTMLAnchorElement) {
    line.appendChild(document.createTextNode(' | '));
    line.appendChild(link);
  }

  const targets: Target[] = [];

  function collect() {
    const rows = document.querySelectorAll<HTMLElement>('tr.athing');
    rows.forEach((row) => {
      const id = idFromRow(row);
      if (!id) return;
      if (row.querySelector(`.${CLASS}`)) return;

      const isComment = row.classList.contains('comtr');
      const link = makeLink();

      if (isComment) {
        const comhead = row.querySelector('.comhead');
        if (!comhead) return;
        const meta: FollowMeta = {
          type: 'comment',
          by: text(comhead.querySelector('.hnuser')),
          snippet: text(row.querySelector('.commtext')),
        };
        appendToLine(comhead, link);
        targets.push({ id, meta, link });
      } else {
        // Story: metadata lives in the following sibling row's subtext.
        const subRow = row.nextElementSibling as HTMLElement | null;
        const line =
          subRow?.querySelector('td.subtext .subline') ??
          subRow?.querySelector('td.subtext');
        if (!line) return;
        const meta: FollowMeta = {
          type: 'story',
          by: text(subRow?.querySelector('.hnuser')),
          snippet: text(
            row.querySelector('.titleline a') ?? row.querySelector('.storylink'),
          ),
        };
        appendToLine(line, link);
        targets.push({ id, meta, link });
      }

      link.addEventListener('click', (e) => {
        e.preventDefault();
        void onToggle(id);
      });
    });
  }

  function render(link: HTMLAnchorElement, following: boolean) {
    link.textContent = following ? 'unfollow' : 'follow';
    link.dataset.following = following ? '1' : '0';
  }

  async function onToggle(id: string) {
    const t = targets.find((x) => x.id === id);
    if (!t) return;
    t.link.textContent = '…';
    const req: ToggleFollowRequest = { type: 'TOGGLE_FOLLOW', id, meta: t.meta };
    const res = (await chrome.runtime.sendMessage(req)) as ToggleFollowResponse;
    render(t.link, !!res?.following);
  }

  async function syncLabels() {
    const ids = [...new Set(targets.map((t) => t.id))];
    if (ids.length === 0) return;
    const req: QueryFollowedRequest = { type: 'QUERY_FOLLOWED', ids };
    const res = (await chrome.runtime.sendMessage(req)) as QueryFollowedResponse;
    const followed = new Set(res?.followed ?? []);
    targets.forEach((t) => render(t.link, followed.has(t.id)));
  }

  collect();
  void syncLabels();
})();
