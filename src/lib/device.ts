export type DeviceKind = "phone" | "tablet" | "desktop";

export function classifyUserAgent(userAgent: string): DeviceKind {
  if (/iPad|Tablet|PlayBook|Silk/i.test(userAgent) || (/Android/i.test(userAgent) && !/Mobile/i.test(userAgent))) {
    return "tablet";
  }
  if (/iPhone|iPod|Android|Windows Phone|IEMobile|BlackBerry/i.test(userAgent)) return "phone";
  return "desktop";
}

// iPadOS Safari reports a desktop Mac user agent. The boot script upgrades that case with maxTouchPoints.
export const DEVICE_BOOT_SCRIPT = `(function(){var ua=navigator.userAgent||"";var kind="desktop";if(/iPad|Tablet|PlayBook|Silk/i.test(ua)||(/Android/i.test(ua)&&!/Mobile/i.test(ua)))kind="tablet";else if(/iPhone|iPod|Android|Windows Phone|IEMobile|BlackBerry/i.test(ua))kind="phone";else if(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)kind="tablet";document.documentElement.dataset.device=kind;})();`;
