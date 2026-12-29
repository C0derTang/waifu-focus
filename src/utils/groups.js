import { idols } from "../constants";

// Display names that can't be derived from the image filename
const NAME_OVERRIDES = {
  rm: "RM",
  jhope: "J-Hope",
  v: "V",
  hueningkai: "Huening Kai",
  myungsoo: "Myungsoo (L)",
};

// Turn a bundled image URL like "/assets/sungkyu-1a2b3c.jpg" into "Sungkyu"
export function memberNameFromSrc(src) {
  const file = String(src).split("/").pop().split("?")[0];
  const base = file.replace(/\.(jpe?g|png|webp|gif)$/i, "").split("-")[0];
  const key = base.toLowerCase();
  if (NAME_OVERRIDES[key]) return NAME_OVERRIDES[key];
  return base.charAt(0).toUpperCase() + base.slice(1);
}

/*
  Every group, built-in and user-created, in one shape:
  { id, name, icon, custom, members: [{ name, image }] }
  Built-in ids are numbers; custom ids are strings like "custom-1700000000000".
*/
export function buildGroupList(customGroups = []) {
  const builtIn = idols.map((g) => ({
    id: g.id,
    name: g.name,
    icon: g.icon,
    custom: false,
    members: g.members.map((src) => ({ name: memberNameFromSrc(src), image: src })),
  }));
  const custom = (customGroups || []).map((g) => ({ ...g, members: g.members || [], custom: true }));
  return [...builtIn, ...custom];
}
