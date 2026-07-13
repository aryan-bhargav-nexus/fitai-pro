import HomeStoryExperience from "@/components/home-story/HomeStoryExperience";

// Website Phase 10 — production switch. This route previously rendered
// <HomeHub /> (components/audience/HomeHub.tsx, the pre-website-phases
// landing page). HomeHub itself was confirmed to have no other callers
// anywhere in the repository (only this file rendered it) — it was not
// deleted, only stopped being rendered here, per Phase 10's explicit
// "don't delete old homepage architecture blindly" instruction. Page-level
// metadata is intentionally omitted: app/layout.tsx's root metadata
// (title, description, canonical "/", Open Graph, Twitter, robots
// index/follow) was audited during Phase 10 and found already accurate
// for this exact page — no override needed.
export default function LandingPage() {
  return <HomeStoryExperience />;
}
