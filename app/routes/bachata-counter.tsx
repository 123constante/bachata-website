import BachataCounterPage, { SEO_INPUT } from "@/modules/bachata-counter/BachataCounterPage";
import { InitialVisiblePageTransition } from "../InitialVisiblePageTransition";
import { seoInputToMeta } from "../seoMeta";
import type { Route } from "./+types/bachata-counter";

// Framework route for /bachata-counter: rendered on the server so crawlers get
// the title, h1, how-to-count text and song list. Same shape as for-organisers.
export const meta: Route.MetaFunction = () => seoInputToMeta(SEO_INPUT);

export default function BachataCounterRoute() {
  return (
    <InitialVisiblePageTransition>
      <BachataCounterPage />
    </InitialVisiblePageTransition>
  );
}
