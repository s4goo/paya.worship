import { execFileSync } from "node:child_process";

// 앞자리는 정식 출시, 둘째 자리는 큰 개선, 셋째 자리는 작은 수정이다.
// a 뒤 숫자는 커밋 수다.
const VERSION = "0.6.14";

export function appVersion() {
  let count = "0";
  try {
    count = execFileSync("git", ["rev-list", "--count", "HEAD"], {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    count = "0";
  }
  return `v${VERSION}a${count}`;
}
