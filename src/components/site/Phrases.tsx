import { Fragment } from "react";

/**
 * A headline that may only wrap between its phrases. Chinese headlines are set
 * with `word-break: keep-all`; Chrome still wraps after a full-width comma there,
 * Safari doesn't and cuts through words instead, so the breaks are spelled out.
 */
export default function Phrases({ children }: { children: string }) {
  return (children.match(/[^，：；]+[，：；]?/g) ?? [children]).map((phrase, i) => (
    <Fragment key={i}>
      {i > 0 && <wbr />}
      {phrase}
    </Fragment>
  ));
}
