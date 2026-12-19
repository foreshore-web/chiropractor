import { imageUrl } from "@/lib/site-data";
import type { SiteContent } from "@/lib/site-schema";

import { Mark } from "./mark";

/** The uploaded logo, or the drawn mark, next to the short clinic name if there is one. */
export function Logo({ clinic }: { clinic: SiteContent["clinic"] }) {
  const logo = imageUrl(clinic.logo);
  return (
    <>
      {logo ? <img src={logo} alt="" className="logo" /> : <Mark className="mark" />}
      {clinic.shortName && <span>{clinic.shortName}</span>}
    </>
  );
}
