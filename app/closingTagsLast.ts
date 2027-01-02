import { Buffer } from "node:buffer";

// React 18 sends </body></html> before React Router's streamed block. React's
// reveal script then writes "$" into Cloudflare's newline above them (P1041,
// P800), so send them last. The </script> is <Scripts>: script text cannot match.
const MARK = Buffer.from("</script></body></html>");
const KEEP = "</script>".length;

export function closingTagsLast() {
  let carry: Buffer = Buffer.alloc(0);
  let held = false;
  return {
    push(chunk: Uint8Array): Buffer {
      if (held) return Buffer.from(chunk);
      const buf = Buffer.concat([carry, chunk]);
      const at = buf.indexOf(MARK);
      if (at !== -1) {
        held = true;
        return Buffer.concat([buf.subarray(0, at + KEEP), buf.subarray(at + MARK.length)]);
      }
      // Wait only for a tail that could be the start of the marker.
      let tail = Math.min(buf.length, MARK.length - 1);
      while (tail > 0 && !buf.subarray(buf.length - tail).equals(MARK.subarray(0, tail))) tail--;
      carry = buf.subarray(buf.length - tail);
      return buf.subarray(0, buf.length - tail);
    },
    end(): Buffer {
      return held ? Buffer.from(MARK.subarray(KEEP)) : carry;
    },
  };
}
