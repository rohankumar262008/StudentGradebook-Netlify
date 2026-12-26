import { describe, expect, it } from "vitest";
import {
  checkDeletionAllowed,
  checkMaxMarksUpdateAllowed,
  checkSemesterChangeAllowed
} from "../subjectSafetyValidator";

describe("SubjectSafetyValidator", () => {
  it("blocks deletion when saved marks exist", () => {
    const err = checkDeletionAllowed("21CS31", 3);
    expect(err).not.toBeNull();
    expect(err).toContain("21CS31");
    expect(err).toContain("3");
  });

  it("allows deletion when zero marks exist", () => {
    expect(checkDeletionAllowed("21CS31", 0)).toBeNull();
  });

  it("blocks semester reassignment when saved marks exist", () => {
    const err = checkSemesterChangeAllowed("21CS31", 3, 4, 2);
    expect(err).not.toBeNull();
    expect(err).toContain("Semester 3");
    expect(err).toContain("Semester 4");
  });

  it("allows keeping the same semester when saved marks exist", () => {
    expect(checkSemesterChangeAllowed("21CS31", 3, 3, 2)).toBeNull();
  });

  it("allows semester reassignment when zero saved marks exist", () => {
    expect(checkSemesterChangeAllowed("21CS31", 3, 4, 0)).toBeNull();
  });

  it("rejects lowering Max CIE below saved internal marks", () => {
    const err = checkMaxMarksUpdateAllowed(40, 50, 45, 42, 87);
    expect(err).not.toBeNull();
  });

  it("rejects lowering Max SEE below saved external marks", () => {
    const err = checkMaxMarksUpdateAllowed(50, 40, 35, 48, 83);
    expect(err).not.toBeNull();
  });

  it("rejects lowering Total Max Marks below saved total marks", () => {
    const err = checkMaxMarksUpdateAllowed(40, 40, 35, 38, 85);
    expect(err).not.toBeNull();
  });

  it("allows valid max marks update >= recorded maximums", () => {
    expect(checkMaxMarksUpdateAllowed(50, 50, 45, 48, 93)).toBeNull();
  });
});
