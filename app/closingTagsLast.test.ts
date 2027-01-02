import { describe, expect, it } from "vitest";
import { closingTagsLast } from "./closingTagsLast";

function run(chunks: string[]): string {
  const tags = closingTagsLast();
  const out = chunks.map((c) => tags.push(new TextEncoder().encode(c)).toString());
  return out.join("") + tags.end().toString();
}

const shell = "<html><body><main>x</main><script></script></body></html><!--$?-->";
const want = "<html><body><main>x</main><script></script><!--$?--><div>late</div></body></html>";

describe("closingTagsLast", () => {
  it("sends the closing tags after the streamed blocks", () => {
    expect(run([shell, "<div>late</div>"])).toBe(want);
  });

  it("finds the marker wherever the chunks split it", () => {
    for (let i = 1; i < shell.length; i++) {
      expect(run([shell.slice(0, i), shell.slice(i), "<div>late</div>"])).toBe(want);
    }
  });

  it("leaves a document without the marker unchanged", () => {
    expect(run(["<p>a</p></scr", "ipt></bo"])).toBe("<p>a</p></script></bo");
  });
});
