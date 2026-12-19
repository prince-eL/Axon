/** A school name drawn like a postal cancellation mark: the visual signature of where a letter came from. */
export function Postmark({ school }: { school: string }) {
  return <span className="postmark">{school}</span>;
}
