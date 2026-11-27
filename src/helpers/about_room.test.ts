import type {
  RoomCorrectionAboutRoom,
  RoomCorrectionCentering,
  RoomCorrectionRingingMode,
} from "@/composables/room-correction/types";
import {
  aboutRoomView,
  alsoFound,
  centeredCurves,
  roomFindings,
  unchangedAreas,
  type AboutRoomView,
} from "@/helpers/about_room";
import { AudioChannel } from "@/plugins/api/interfaces";
import { describe, expect, it } from "vitest";
import { roomCorrectionResult } from "../../tests/fixtures/roomCorrection";

const ROOM: RoomCorrectionAboutRoom = {
  freq_hz: [100, 1000],
  channels: { FL: { before_db: [0, 0], after_db: [0, 0] } },
};

const VIEW: AboutRoomView = {
  room: ROOM,
  ringing: [],
  centering: null,
  timing: null,
  summary: { corrected_range_hz: [50, 4700], unchanged_ranges_hz: [] },
  quick: false,
  reflections: [],
  speakerBass: false,
  earlySound: {},
  variant: "parametric",
  phone: true,
  seat: true,
};

describe("aboutRoomView", () => {
  const ringing: RoomCorrectionRingingMode[] = [
    { freq_hz: 129, channels: [AudioChannel.FL], before_s: 0.4, after_s: 0.1 },
  ];
  const view = (ringingCorrection: boolean) =>
    aboutRoomView({
      capture: null,
      calibration: null,
      mode: "seat",
      result: roomCorrectionResult({
        ringing,
        design: {
          sound: { preset: "neutral", bass_db: 0, treble_db: 0 },
          options: { ringing_correction: ringingCorrection },
        },
      }),
    });

  it("claims no shorter ringing once ringing correction is off", () => {
    expect(view(true).ringing).toEqual(ringing);
    expect(view(false).ringing).toEqual([]);
  });

  it("blames no phone for a result whose microphone it does not know", () => {
    expect(view(true).phone).toBe(false);
  });

  it("blames no phone whose microphone limits a calibration or the user lifted", () => {
    const PHONE = {
      connected: false,
      platform: "ios",
      model: "iPhone",
      level_dbfs: null,
    } as const;
    const phoneView = (
      calibrated: boolean,
      options: Record<string, boolean> = {},
    ) =>
      aboutRoomView({
        capture: PHONE,
        calibration: calibrated
          ? { calibration_id: "cal-1", name: "mic.txt" }
          : null,
        mode: "seat",
        result: roomCorrectionResult({
          design: {
            sound: { preset: "neutral", bass_db: 0, treble_db: 0 },
            options,
          },
        }),
      }).phone;

    expect(phoneView(false)).toBe(true);
    expect(phoneView(true)).toBe(false);
    expect(phoneView(false, { ignore_mic_limits: true })).toBe(false);
  });
});

describe("alsoFound", () => {
  const balance = (centering: RoomCorrectionCentering, seat = true) =>
    alsoFound({ ...VIEW, centering, seat }).find(
      (item) => item.key === "balance",
    );

  it("names an arrival difference between the speakers from 0.1 ms only", () => {
    expect(
      balance({ level_db: 0.2, delay_ms: 0.09, delay_applied: false }),
    ).toBeUndefined();
    expect(
      balance({ level_db: 0.2, delay_ms: 0.42, delay_applied: true }),
    ).toMatchObject({
      title: "The left speaker reaches you first.",
      text: "The left speaker is heard 0.42 ms before the right speaker. The correction holds it back to match.",
      status: "Corrected",
    });
  });

  it("names the louder speaker as corrected only in a seat session", () => {
    const louder = { level_db: 1.6, delay_ms: 0.05, delay_applied: false };
    expect(balance(louder)).toMatchObject({
      title: "The right speaker is slightly louder.",
      text: "By 1.6 dB at your seat. The correction turns it down to match.",
      status: "Corrected",
    });
    expect(balance(louder, false)).toMatchObject({
      text: "By 1.6 dB, combined over the spots you measured.",
      status: "Not corrected",
    });
  });

  it("says what the picked timing version leaves of the late bass, by the later speaker", () => {
    const timing = {
      FL: { before_ms: 21.4, after_ms: { bass_timing: 4.2, full_timing: 1 } },
      FR: { before_ms: 18.6, after_ms: { bass_timing: 6.8, full_timing: 2.4 } },
    };
    const late = (variant: AboutRoomView["variant"]) =>
      alsoFound({ ...VIEW, timing, variant }).find(
        (item) => item.key === "bass_timing",
      );

    expect(late("parametric")).toMatchObject({
      text: "21 ms on the left, 19 ms on the right. Bass timing brings it to about 7 ms.",
      status: "Optional, in Advanced settings",
    });
    expect(late("full_timing")).toMatchObject({
      text: "21 ms on the left, 19 ms on the right. Full timing brings it to about 2 ms.",
      status: "Corrected",
    });
  });
});

describe("unchangedAreas", () => {
  const summary = {
    corrected_range_hz: [50, 4700] as [number, number],
    unchanged_ranges_hz: [[1700, 1900] as [number, number]],
  };

  it("explains each gray area by where it lies", () => {
    const areas = unchangedAreas({ ...VIEW, summary });

    expect(areas.map((area) => [area.range, area.reason])).toEqual([
      [[20, 50], "Too low for these speakers."],
      [[1700, 1900], "The measurement was not certain enough here."],
      [[4700, 20000], "A phone microphone is not accurate up here."],
    ]);
  });

  it("leaves the whole audible range unchanged when nothing is corrected", () => {
    const areas = unchangedAreas({
      ...VIEW,
      summary: { corrected_range_hz: null, unchanged_ranges_hz: [] },
    });

    expect(areas).toEqual([
      {
        range: [20, 20000],
        reason: "This correction leaves the sound unchanged.",
      },
    ]);
  });
});

describe("roomFindings", () => {
  const mode = (
    freq_hz: number,
    before_s: number,
    after_s: number,
  ): RoomCorrectionRingingMode => ({
    freq_hz,
    channels: [AudioChannel.FL],
    before_s,
    after_s,
  });

  it("numbers the ringing notes the correction shortens by 0.05 s or more, then the echoes", () => {
    const findings = roomFindings({
      ...VIEW,
      ringing: [mode(40, 0.3, 0.26), mode(60, 0.3, 0.24), mode(129, 0.4, 0.1)],
      reflections: [
        {
          extra_cm: 120,
          channels: [AudioChannel.FL],
          spots: 3,
          spots_total: 5,
        },
      ],
    });

    expect(findings.map((item) => [item.number, item.chart, item.at])).toEqual([
      [1, "response", 60],
      [2, "response", 129],
      [3, "early", 120 / 34.3],
    ]);
    expect(findings[2]).toMatchObject({
      title: "Echo near the left speaker",
      text: "A hard surface sends the sound a second time. It travels 120 cm further and arrives 3.5 ms late. Heard at 3 of 5 spots.",
    });
  });

  it("names no direction for the echo of a single speaker", () => {
    const [echo] = roomFindings({
      ...VIEW,
      reflections: [
        {
          extra_cm: 120,
          channels: [AudioChannel.ALL],
          spots: 1,
          spots_total: 1,
        },
      ],
    });

    expect(echo.title).toBe("Echo from a nearby surface");
  });
});

describe("centeredCurves", () => {
  it("moves both curves of a speaker by the mean of its measured curve from 200 Hz to 2 kHz", () => {
    const curves = centeredCurves({
      freq_hz: [100, 200, 2000, 5000],
      channels: {
        FL: { before_db: [9, 4, 6, 9], after_db: [5, 5, 5, 5] },
      },
    });

    expect(curves.FL).toEqual({ before: [4, -1, 1, 4], after: [0, 0, 0, 0] });
  });
});
