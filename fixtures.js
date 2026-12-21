import { readFileSync } from "node:fs";
export function tables() {
  const data = ["EOH", "BLOK12", "BLOK34", "BLOK5", "ASUMSI"].map((f) =>
    readFileSync("testdata/" + f + ".csv", "utf8")
      .trim()
      .split("\n")
      .map((row) => row.split(",")),
  );
  return data;
}
