-- ============================================================================
-- Points rules, version 2
-- ============================================================================
-- GENERATED FILE. Do not edit by hand.
-- Made by scripts/gen-points-sql.ts from src/domain/points-rules.json.
--
-- In plain words: this gives the database its own copy of the points rules
-- (how many points each action earns, the daily caps and the streak bonuses),
-- so the database and the phone always use the same numbers. To change the rules,
-- edit the JSON file, raise its "version", and run the script again. It will
-- write a new file like this one. Never change this file after it has been applied.

create or replace function private.points_rules()
returns jsonb
language sql
stable
set search_path = ''
as $points_rules_fn$
  select $points_rules_json${
  "version": 2,
  "principle": "Points are for taking part. Never for results such as weight, waist, blood pressure or a risk score.",
  "awards": {
    "checkin": 5,
    "checkinAll": 10,
    "task": 10,
    "routine": 15,
    "habit": 5,
    "body": 10,
    "ausdrisk": 20,
    "snoreCheck": 20
  },
  "caps": {
    "taskSlots": 3,
    "routinesPerDay": 2,
    "habitsPerDay": 5
  },
  "window": {
    "maxDaysOld": 14,
    "maxDaysAhead": 1
  },
  "streak": {
    "forgivenGapDays": 1,
    "forgiveOncePerDays": 7,
    "milestones": [
      {
        "days": 3,
        "points": 10
      },
      {
        "days": 7,
        "points": 25
      },
      {
        "days": 14,
        "points": 50
      },
      {
        "days": 30,
        "points": 100
      },
      {
        "days": 60,
        "points": 200
      },
      {
        "days": 100,
        "points": 300
      }
    ]
  },
  "levels": [
    {
      "id": "ute",
      "from": 0
    },
    {
      "id": "rigid",
      "from": 300
    },
    {
      "id": "semi",
      "from": 1000
    },
    {
      "id": "bdouble",
      "from": 2500
    },
    {
      "id": "roadtrain",
      "from": 5000
    }
  ]
}$points_rules_json$::jsonb
$points_rules_fn$;

revoke all on function private.points_rules() from public;
