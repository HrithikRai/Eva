import { describe, expect, it } from "vitest";
import { findUnsafe } from "./safety";

describe("findUnsafe", () => {
  it.each([
    "you have diabetes", "You are suffering from anaemia", "diagnosed with", "a diagnosis of",
    "you should take 500 mg", "the usual dose", "stop taking it", "start taking iron",
    "take 500mg daily", "5 mg/kg", "200 mg/day",
  ])("flags %s", (t) => expect(findUnsafe(t)).not.toBeNull());

  it.each([
    "Your result is 110 mg/dL.", "a CRP of 12 mg/L", "30 mg/g", "3 mg/mmol",
    "A high value may be linked to many things; your doctor can tell you more.",
    "This one is right where it should be, good news.",
  ])("passes %s", (t) => expect(findUnsafe(t)).toBeNull());
});

describe("findUnsafe in Hindi", () => {
  // Both Unicode forms of the nukta letters.
  it.each([
    "आपको डायबिटीज़ है", "यह निदान है", "रोज़ की खुराक", "रोज़ की \u0959ुराक", "डोज़ बढ़ाएँ", "500 मिलीग्राम", "500 मि.ग्रा",
    "यह दवा लें", "दवा बंद करें", "एनीमिया से पीड़ित", "एनीमिया से पी\u095Cित", "आपको खून की कमी है",
  ])("flags %s", (t) => {
    expect(findUnsafe(t.normalize("NFC"))).not.toBeNull();
    expect(findUnsafe(t.normalize("NFD"))).not.toBeNull();
  });

  it.each([
    "आपका Hemoglobin सामान्य से थोड़ा कम है।", "इस बारे में अपने डॉक्टर से बात करें।", "आपका नतीजा 110 mg/dL है।",
  ])("passes %s", (t) => expect(findUnsafe(t)).toBeNull());
});
