import { globeIcon, serverIcon } from "@24vlh/jsy-css/icons/core.js";
import { profileIcon, teamIcon } from "@24vlh/jsy-css/icons/social.js";

export const pages = [
  { id: "overview", title: "Overview", icon: serverIcon },
  { id: "profile", title: "Client profile", icon: teamIcon },
  { id: "remote", title: "Remote access", icon: globeIcon },
  { id: "account", title: "Account", icon: profileIcon },
] as const;

export type Page = (typeof pages)[number]["id"];

/** Each page has its own address, so Back, a reload and a bookmark lead to it. */
export const addressOf = (id: Page) => `${location.pathname}${location.search}#${id}`;
export const currentPage = () => pages.find(({ id }) => `#${id}` === location.hash)?.id;
