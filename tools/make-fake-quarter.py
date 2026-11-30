from __future__ import annotations

from collections import Counter
from datetime import date, datetime
from pathlib import Path
import os
import random
import re
import zipfile

from openpyxl import Workbook


ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = ROOT / "test-data" / "fake-quarter"
SEED = 20261130
TREND_AGENT_COUNT = 12
# These fixed-seed profiles reverse sampled C-Sat direction with a smaller trend.
CSAT_REVERSAL_AGENTS = {"FAKE-AGENT-0063", "FAKE-AGENT-0118"}

FIRST_NAMES = """
Amina Liora Celine Noura Dalia Soraya Talia Mira Renata Imani Selene Noemi
Yasmin Anisa Maren Kaia Leona Samira Nadia Farah Inez Elian Kellan Dorian
Tariq Idris Malik Jamil Kenan Soren Zain Nabil Rafael Amir Hadi Rafiq Naveen
Yara Ayla Liana Lina Yasira Amira Celia Zara Ari Oren Tarek Zoya Nia Rami
Kiran Darian Elias Salma Jara Navin Amari Ilan Saira Mina Rayan Sabine Jamila
Rania Lamis Tessa Sabria Maris
""".split()

LAST_NAMES = """
Veylan Corvane Merrow Talver Delsin Orvelli Kesmar Norell Valmere Sorevan
Dovran Calverin Vernell Solmere Tervane Elvane Correll Vannor Kestrel Ravell
Mavrin Vostel Veloran Ardel Brelan Malven Kendari Verelan Norvane Turrell
Ovellan Selvar Delvane Marrick Caldera Avenor Mornell Kelver Isorin Camber
Elvaris Sarven Olenar Valtor Vesper Kellanor Endari Venlo Malver Torren
Kessell Belmar Sorrel Varel Ravelin Asteran Wellor Kaelvane Vexley Solvar
Merren Vennor Talorin Arvane Esker Lorren Dareth Stellan Corvall Marovan
Rellan Calven Berellan Serevan Veynor Keslan Ordel Kalvern Avren Nelvar
Tovell Kestral Morlen Verano Terval Ravorn Bellan Navelle Serrick Verran
Elsden Veyrell Tersin Malverin Corvalen Ashenor Traven Melvar Sevran Olvera
Quellan Tirren Halvorn Nerys Alven Kervane Serral Marrel Elloran Fenwick
Tovaren Vensley Calvorn Trelane
""".split()

TIER_COUNTS = (
    ("top", 53),
    ("above_average", 87),
    ("middle", 123),
    ("below_average", 52),
    ("outlier_high", 18),
    ("outlier_low", 17),
)
TIER_SCORE = {
    "top": 1.35,
    "above_average": 0.68,
    "middle": 0.0,
    "below_average": -0.72,
    "outlier_high": 2.8,
    "outlier_low": -2.8,
}
METRICS = ("volume", "csat", "aht", "resolve2", "resolve3")
MONTHS = (7, 8, 9)

HEADERS = {
    "Call_Details": ("Date", "Employee ID", "Agent Name", "Calls", "AHT Seconds"),
    "Distribution": ("Date", "Employee ID", "Agent Name", "Supervisor", "ACM Name"),
    "Resolve": ("Date", "Employee ID", "Agent Name", "2Hr Resolution Rate", "3 Day Resolution Rate"),
    "VOC": ("Date", "Employee ID", "Agent Name", "Surveys", "Promoters"),
}
SHEET_NAMES = {
    "Call_Details": "Call Details",
    "Distribution": "Distribution",
    "Resolve": "Resolve",
    "VOC": "VOC",
}


def clamp(value: float, lower: float, upper: float) -> float:
    return max(lower, min(upper, value))


def date_rows(year: int, month: int) -> list[date]:
    days_in_month = (date(year + (month == 12), month % 12 + 1, 1) - date(year, month, 1)).days
    return [
        date(year, month, day)
        for day in range(1, days_in_month + 1)
        if date(year, month, day).weekday() < 5
    ]


def make_names() -> list[str]:
    pairs = [(first, last) for first in FIRST_NAMES for last in LAST_NAMES]
    random.Random(SEED).shuffle(pairs)
    names = [f"{first} {last}" for first, last in pairs[:380]]
    if len(set(names)) != 380:
        raise ValueError("Synthetic name list must contain 380 unique full names.")
    return names


def make_tiers(agent_ids: list[str]) -> dict[str, str]:
    shuffled = agent_ids[:]
    random.Random(SEED).shuffle(shuffled)
    tiers = {}
    cursor = 0
    for tier, count in TIER_COUNTS:
        for agent_id in shuffled[cursor : cursor + count]:
            tiers[agent_id] = tier
        cursor += count

    fixed = set()

    def force_tier(agent_id: str, target: str) -> None:
        if tiers[agent_id] == target:
            return
        donor = next(
            candidate
            for candidate in agent_ids
            if tiers[candidate] == target and candidate not in fixed
        )
        tiers[donor], tiers[agent_id] = tiers[agent_id], tiers[donor]
        fixed.add(agent_id)

    force_tier("FAKE-AGENT-0001", "below_average")
    force_tier("FAKE-AGENT-0002", "above_average")
    force_tier("FAKE-AGENT-0003", "below_average")
    force_tier("FAKE-AGENT-0004", "middle")
    if Counter(tiers.values()) != Counter(dict(TIER_COUNTS)):
        raise ValueError("Tier allocation does not match the requested counts.")
    return tiers


def make_profiles(agent_ids: list[str], tiers: dict[str, str]) -> dict[str, dict]:
    profiles = {}
    for agent_id in agent_ids:
        number = int(agent_id[-4:])
        rng = random.Random(8017 + number)
        strength = METRICS[number % len(METRICS)]
        weakness = METRICS[(number + 2) % len(METRICS)]
        biases = {
            metric: rng.gauss(0, 0.22)
            + (0.78 if metric == strength else 0)
            - (0.82 if metric == weakness else 0)
            for metric in METRICS
        }
        if agent_id == "FAKE-AGENT-0003":
            biases["volume"] += 1.75
            biases["csat"] -= 1.55
        elif agent_id == "FAKE-AGENT-0004":
            biases["csat"] += 1.35
            biases["resolve2"] -= 1.25

        profile_rng = random.Random(4103 + number)
        monthly_noise = [
            profile_rng.gauss(0, 0.07) + change
            for change in (-0.05, 0.02, 0.03)
        ]

        profiles[agent_id] = {
            "base": TIER_SCORE[tiers[agent_id]],
            "biases": biases,
            "monthly_noise": monthly_noise,
            "trend": (0.0, 0.0, 0.0),
            "resolve2_trend": (0.0, 0.0, 0.0),
            "csat_trend": (0.0, 0.0, 0.0),
            "aht_trend": (0, 0, 0),
            "survey_rate": profile_rng.uniform(0.055, 0.085),
        }

    trend_candidates = [
        agent_id
        for agent_id in sorted(agent_ids)
        if tiers[agent_id] == "middle"
        and abs(profiles[agent_id]["biases"]["csat"]) <= 0.3
        and agent_id not in CSAT_REVERSAL_AGENTS
    ]
    if len(trend_candidates) < TREND_AGENT_COUNT * 2:
        raise ValueError("Not enough middle-tier agents for the trend profiles.")

    for agent_id in trend_candidates[:TREND_AGENT_COUNT]:
        profiles[agent_id].update(
            trend=(-0.35, 0.0, 0.35),
            resolve2_trend=(-2.8, 0.0, 2.8),
            csat_trend=(-5.0, 0.0, 5.0),
            aht_trend=(18, 0, -18),
            survey_rate=0.12,
        )
    for agent_id in trend_candidates[TREND_AGENT_COUNT : TREND_AGENT_COUNT * 2]:
        profiles[agent_id].update(
            trend=(0.35, 0.0, -0.35),
            resolve2_trend=(2.8, 0.0, -2.8),
            csat_trend=(5.0, 0.0, -5.0),
            aht_trend=(-18, 0, 18),
            survey_rate=0.12,
        )
    return profiles


def binomial(rng: random.Random, count: int, probability: float) -> int:
    return sum(rng.random() < probability for _ in range(count))


def make_metrics(
    agent_ids: list[str], profiles: dict[str, dict]
) -> dict[tuple[date, str], dict[str, float | int]]:
    results = {}
    for month_index, month in enumerate(MONTHS):
        for workday in date_rows(2026, month):
            day_seed = int(workday.strftime("%Y%m%d"))
            for agent_id in agent_ids:
                number = int(agent_id[-4:])
                profile = profiles[agent_id]
                rng = random.Random(SEED + number * 1_000_003 + day_seed * 13)
                common = (
                    profile["base"]
                    + profile["monthly_noise"][month_index]
                    + profile["trend"][month_index]
                )

                def skill(metric: str) -> float:
                    return common + profile["biases"][metric] + rng.gauss(0, 0.13)

                calls = int(clamp(round(36 + 6.2 * skill("volume") + rng.gauss(0, 3.8)), 8, 75))
                aht = int(clamp(
                    round(
                        425
                        - 54 * skill("aht")
                        + rng.gauss(0, 18)
                        + profile["aht_trend"][month_index]
                    ),
                    210,
                    900,
                ))
                csat = clamp(
                    91
                    + 5.3 * skill("csat")
                    + rng.gauss(0, 1.8)
                    + profile["csat_trend"][month_index],
                    60,
                    99.5,
                ) / 100
                survey_rate = clamp(
                    profile["survey_rate"] + rng.gauss(0, 0.004), 0.035, 0.12
                )
                surveys = binomial(rng, calls, survey_rate)
                promoters = binomial(rng, surveys, csat)
                resolve2 = clamp(
                    93.1
                    + 2.4 * skill("resolve2")
                    + rng.gauss(0, 1.8)
                    + profile["resolve2_trend"][month_index],
                    42,
                    99.8,
                )
                resolve3 = clamp(
                    86 + 6.0 * skill("resolve3") + rng.gauss(0, 1.8),
                    30,
                    min(resolve2 - 0.25, 99.3),
                )
                results[(workday, agent_id)] = {
                    "Calls": calls,
                    "AHT Seconds": aht,
                    "Surveys": surveys,
                    "Promoters": promoters,
                    "2Hr Resolution Rate": round(resolve2, 4),
                    "3 Day Resolution Rate": round(resolve3, 4),
                }
    return results


def save_deterministic(workbook: Workbook, output_path: Path) -> None:
    workbook.properties.creator = "Synthetic workbook generator"
    workbook.properties.lastModifiedBy = "Synthetic workbook generator"
    workbook.properties.title = output_path.stem
    workbook.properties.subject = "Q3 2026 dashboard test data"
    workbook.properties.description = "Generated synthetic data; no real individuals."
    workbook.properties.keywords = "synthetic, dashboard, V3"
    workbook.properties.created = datetime(2026, 11, 30)
    workbook.properties.modified = datetime(2026, 11, 30)
    workbook.save(output_path)

    packed_path = output_path.with_name(output_path.name + ".repack")
    try:
        with zipfile.ZipFile(output_path, "r") as source:
            with zipfile.ZipFile(
                packed_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9
            ) as target:
                for member in sorted(source.namelist()):
                    source_info = source.getinfo(member)
                    fixed_info = zipfile.ZipInfo(member, date_time=(2020, 1, 1, 0, 0, 0))
                    fixed_info.compress_type = zipfile.ZIP_DEFLATED
                    fixed_info.create_system = source_info.create_system
                    fixed_info.external_attr = source_info.external_attr
                    fixed_info.flag_bits = source_info.flag_bits
                    content = source.read(member)
                    if member == "docProps/core.xml":
                        content, replacements = re.subn(
                            rb"(<dcterms:modified\b[^>]*>).*?(</dcterms:modified>)",
                            rb"\g<1>2026-11-30T00:00:00Z\g<2>",
                            content,
                        )
                        if replacements != 1:
                            raise ValueError("Could not normalize workbook modified timestamp.")
                    target.writestr(
                        fixed_info,
                        content,
                        compress_type=zipfile.ZIP_DEFLATED,
                        compresslevel=9,
                    )
        os.replace(packed_path, output_path)
    finally:
        if packed_path.exists():
            packed_path.unlink()


def make_workbook(
    kind: str,
    month: int,
    agent_ids: list[str],
    agent_names: dict[str, str],
    supervisors_by_agent: dict[str, str],
    acms_by_supervisor: dict[str, str],
    metrics: dict[tuple[date, str], dict[str, float | int]],
) -> tuple[Path, dict]:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = SHEET_NAMES[kind]
    sheet.append(HEADERS[kind])
    widths = [15.83203125] * 5
    if kind == "Resolve":
        widths[3:] = [21.83203125, 23.83203125]
    elif kind == "VOC":
        widths = [13.0] * 5
    for index, width in enumerate(widths, start=1):
        sheet.column_dimensions[chr(64 + index)].width = width

    monthly_total = {
        "calls": 0,
        "surveys": 0,
        "promoters": 0,
        "aht_x_calls": 0,
        "resolve2_x_calls": 0,
        "resolve3_x_calls": 0,
    }
    for workday in date_rows(2026, month):
        for agent_id in agent_ids:
            row_metrics = metrics[(workday, agent_id)]
            base = [workday, agent_id, agent_names[agent_id]]
            if kind == "Call_Details":
                row = base + [row_metrics["Calls"], row_metrics["AHT Seconds"]]
            elif kind == "Distribution":
                supervisor = supervisors_by_agent[agent_id]
                row = base + [supervisor, acms_by_supervisor[supervisor]]
            elif kind == "Resolve":
                row = base + [
                    row_metrics["2Hr Resolution Rate"],
                    row_metrics["3 Day Resolution Rate"],
                ]
            else:
                row = base + [row_metrics["Surveys"], row_metrics["Promoters"]]
            sheet.append(row)
            sheet.cell(sheet.max_row, 1).number_format = "yyyy-mm-dd"

            calls = row_metrics["Calls"]
            monthly_total["calls"] += calls
            monthly_total["surveys"] += row_metrics["Surveys"]
            monthly_total["promoters"] += row_metrics["Promoters"]
            monthly_total["aht_x_calls"] += row_metrics["AHT Seconds"] * calls
            monthly_total["resolve2_x_calls"] += row_metrics["2Hr Resolution Rate"] * calls
            monthly_total["resolve3_x_calls"] += row_metrics["3 Day Resolution Rate"] * calls

    output_path = OUTPUT_DIR / f"{kind}_2026-{month:02d}_V3.xlsx"
    save_deterministic(workbook, output_path)
    workbook.close()
    return output_path, monthly_total


def main() -> None:
    names = make_names()
    agent_ids = [f"FAKE-AGENT-{index:04d}" for index in range(1, 351)]
    acm_names = names[:5]
    supervisor_names = names[5:30]
    agent_names = {agent_id: names[30 + index] for index, agent_id in enumerate(agent_ids)}
    supervisors_by_agent = {
        agent_id: supervisor_names[(index - 1) // 14]
        for index, agent_id in enumerate(agent_ids, start=1)
    }
    acms_by_supervisor = {
        supervisor: acm_names[index // 5]
        for index, supervisor in enumerate(supervisor_names)
    }
    if (
        len(set(names)) != 380
        or len(agent_names) != 350
        or len(set(acm_names + supervisor_names + list(agent_names.values()))) != 380
        or len(set(supervisors_by_agent.values())) != 25
        or len(set(acms_by_supervisor.values())) != 5
        or any("fake" in name.casefold() for name in names)
    ):
        raise ValueError("Synthetic names or reporting hierarchy are invalid.")
    tiers = make_tiers(agent_ids)
    profiles = make_profiles(agent_ids, tiers)
    metrics = make_metrics(agent_ids, profiles)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    month_totals = {}
    for month in MONTHS:
        month_totals[month] = {}
        for kind in HEADERS:
            output_path, totals = make_workbook(
                kind,
                month,
                agent_ids,
                agent_names,
                supervisors_by_agent,
                acms_by_supervisor,
                metrics,
            )
            month_totals[month].update(totals)
            print(f"Generated {output_path.relative_to(ROOT)}")

    print("Hierarchy: 350 agents, 25 supervisors, 5 ACMs")
    print("Tier counts:", dict(TIER_COUNTS), "(outliers: 18 high, 17 low)")
    print("Month | Calls | Surveys | Promoters | Detractors | C-Sat | AHT s | 2HR | 3DR")
    for month, totals in month_totals.items():
        surveys = totals["surveys"]
        promoters = totals["promoters"]
        calls = totals["calls"]
        print(
            f"2026-{month:02d} | {calls:,} | {surveys:,} | {promoters:,} | "
            f"{surveys - promoters:,} | {100 * promoters / surveys:.2f}% | "
            f"{totals['aht_x_calls'] / calls:.2f} | "
            f"{totals['resolve2_x_calls'] / calls:.2f}% | "
            f"{totals['resolve3_x_calls'] / calls:.2f}%"
        )


if __name__ == "__main__":
    main()
