// Exploratory probe of krama.karnataka.gov.in/Reports/Main_rep.
// Goal: learn the multi-step ASP.NET postback flow + report HTML shape so we can build a
// proper scraper. NOT a production ingest; safe to run once.

import { config } from "dotenv";
config({ path: ".env.local" });

import * as cheerio from "cheerio";
import * as fs from "fs";

const BASE = "https://krama.karnataka.gov.in/Reports/Main_rep";
const UA = "ComPrice/1.0 (market-intelligence; ops@hoovu.com)";

// Manual cookie jar (simple): stores Set-Cookie pairs and replays them.
class Jar {
  private cookies = new Map<string, string>();
  capture(headers: Headers) {
    const sc = headers.getSetCookie?.() ?? [];
    for (const line of sc) {
      const m = /^([^=]+)=([^;]*)/.exec(line);
      if (m) this.cookies.set(m[1], m[2]);
    }
  }
  asHeader(): string {
    return Array.from(this.cookies.entries()).map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

interface ViewState {
  __VIEWSTATE: string;
  __VIEWSTATEGENERATOR: string;
  __EVENTVALIDATION: string;
}

function extractViewState(html: string): ViewState {
  const $ = cheerio.load(html);
  const get = (n: string) => $(`input[name="${n}"]`).attr("value") ?? "";
  return {
    __VIEWSTATE: get("__VIEWSTATE"),
    __VIEWSTATEGENERATOR: get("__VIEWSTATEGENERATOR"),
    __EVENTVALIDATION: get("__EVENTVALIDATION"),
  };
}

async function get(jar: Jar, url: string): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": UA, Cookie: jar.asHeader() } });
  jar.capture(res.headers);
  return res.text();
}

async function post(jar: Jar, url: string, body: Record<string, string>): Promise<string> {
  const fd = new URLSearchParams();
  for (const [k, v] of Object.entries(body)) fd.append(k, v);
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "User-Agent": UA,
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: jar.asHeader(),
      Referer: url,
    },
    body: fd.toString(),
  });
  jar.capture(res.headers);
  return res.text();
}

function dumpStructure(label: string, html: string) {
  console.log(`\n========== ${label} ==========`);
  console.log("length:", html.length);
  const $ = cheerio.load(html);
  console.log("title:", $("title").text().trim());
  console.log("forms:", $("form").length);
  $("select").each((_, el) => {
    const $el = $(el);
    const name = $el.attr("name");
    const opts = $el.find("option").length;
    console.log(`  <select name=${name}> opts=${opts}`);
    $el.find("option").slice(0, 5).each((__, o) => {
      const $o = $(o);
      console.log(`    ${JSON.stringify($o.attr("value"))} -> ${JSON.stringify($o.text().trim())}`);
    });
  });
  $("input[type='text'],input[type='radio'],input[type='submit'],input[type='hidden']")
    .filter((_, el) => /Main|Btn|TxtDate|RadBtn|Drop/.test($(el).attr("name") || ""))
    .each((_, el) => {
      const $el = $(el);
      console.log(`  <input type=${$el.attr("type")} name=${$el.attr("name")} value=${JSON.stringify(($el.attr("value") || "").slice(0, 40))}>`);
    });
  console.log("tables on page:", $("table").length);
}

async function main() {
  const jar = new Jar();

  // Step 1
  const html1 = await get(jar, BASE);
  fs.writeFileSync("/tmp/kmv1.html", html1);
  dumpStructure("STEP 1 (initial)", html1);
  const vs1 = extractViewState(html1);

  // The radios don't auto-postback; submit the form in one shot via BtnRep.
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const dd = String(yesterday.getDate()).padStart(2, "0");
  const mm = String(yesterday.getMonth() + 1).padStart(2, "0");
  const yy = yesterday.getFullYear();
  const dateStr = `${dd}-${mm}-${yy}`;

  const html3 = await post(jar, BASE, {
    __EVENTTARGET: "",
    __EVENTARGUMENT: "",
    __VIEWSTATE: vs1.__VIEWSTATE,
    __VIEWSTATEGENERATOR: vs1.__VIEWSTATEGENERATOR,
    __EVENTVALIDATION: vs1.__EVENTVALIDATION,
    "_ctl0:MainContent:RadBtnSel": "S",
    "_ctl0:MainContent:TxtDate": dateStr,
    "_ctl0:MainContent:BtnRep": "View Report",
  });
  fs.writeFileSync("/tmp/kmv3.html", html3);
  dumpStructure(`STEP 3 (state report for ${dateStr})`, html3);

  // Try printing first table sample
  const $ = cheerio.load(html3);
  const tables = $("table");
  console.log(`\nFound ${tables.length} tables. Inspecting any with >5 rows:`);
  tables.each((i, t) => {
    const rows = $(t).find("tr");
    if (rows.length > 5) {
      console.log(`\nTable ${i} (rows=${rows.length}):`);
      rows.slice(0, 4).each((_, r) => {
        const cells = $(r).find("th,td").map((__, c) => $(c).text().trim().replace(/\s+/g, " ")).get();
        console.log("  |", cells.join(" | "));
      });
    }
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
