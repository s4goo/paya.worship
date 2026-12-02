import { XMLParser, XMLValidator } from "fast-xml-parser";

export const MAX_SCORE_BYTES = 2 * 1024 * 1024;

export function musicXmlError(xml: string): string | null {
  // Standard MusicXML DOCTYPE declarations are common. Custom entities are not needed.
  if (/<!ENTITY\s/i.test(xml) || XMLValidator.validate(xml) !== true) {
    return "올바른 MusicXML 파일을 선택해 주세요.";
  }
  try {
    const document = new XMLParser({ processEntities: false }).parse(xml);
    if (!Object.hasOwn(document, "score-partwise")) return "score-partwise 형식의 MusicXML을 선택해 주세요.";
  } catch {
    return "MusicXML 파일을 읽지 못했습니다.";
  }
  return null;
}
