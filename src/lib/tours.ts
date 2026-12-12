/**
 * 3D / virtual tour links. Only well-known tour providers are accepted, and links are turned into
 * their official embeddable form. Client-safe (no server imports).
 */
export interface Tour {
  /** canonical https link as stored */
  url: string;
  /** iframe src */
  embed: string;
  provider: string;
  /** true for 3D walk-throughs, false for video walk-throughs */
  is3d: boolean;
}

const hostIs = (h: string, d: string) => h === d || h.endsWith(`.${d}`);

export function parseTour(raw: string | null | undefined): Tour | null {
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  const h = u.hostname.toLowerCase();
  const url = u.toString();

  if (hostIs(h, "matterport.com")) {
    const m = u.searchParams.get("m");
    if (!m || !/^[A-Za-z0-9]{5,20}$/.test(m)) return null;
    return { url, embed: `https://my.matterport.com/show/?m=${m}&play=1&qs=1`, provider: "Matterport", is3d: true };
  }
  if (hostIs(h, "zillow.com") && /^\/view-imx\//.test(u.pathname))
    return { url, embed: url, provider: "Zillow 3D Home", is3d: true };
  if (hostIs(h, "youriguide.com") || hostIs(h, "iguide.to")) return { url, embed: url, provider: "iGUIDE", is3d: true };
  if (hostIs(h, "kuula.co")) return { url, embed: url, provider: "Kuula", is3d: true };
  if (hostIs(h, "cloudpano.com")) return { url, embed: url, provider: "CloudPano", is3d: true };
  if (hostIs(h, "giraffe360.com")) return { url, embed: url, provider: "Giraffe360", is3d: true };
  if (hostIs(h, "ricoh360.com")) return { url, embed: url, provider: "RICOH360 Tours", is3d: true };

  const yt =
    (hostIs(h, "youtube.com") && (u.searchParams.get("v") || u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1])) ||
    (h === "youtu.be" && u.pathname.slice(1, 12));
  if (yt && /^[\w-]{11}$/.test(yt))
    return { url, embed: `https://www.youtube-nocookie.com/embed/${yt}?rel=0`, provider: "YouTube", is3d: false };
  const vimeo = hostIs(h, "vimeo.com") && u.pathname.match(/^\/(?:video\/)?(\d{6,12})/)?.[1];
  if (vimeo) return { url, embed: `https://player.vimeo.com/video/${vimeo}?dnt=1`, provider: "Vimeo", is3d: false };
  return null;
}

export const TOUR_PROVIDERS = "Matterport, Zillow 3D Home, iGUIDE, Kuula, CloudPano, Giraffe360, RICOH360, YouTube or Vimeo";
