/**
 * Pure validation rules for protecting existing student marks when deleting or editing subjects.
 */

export function checkDeletionAllowed(subjectCode: string, existingMarksCount: number): string | null {
  if (existingMarksCount > 0) {
    return (
      `Cannot delete subject ${subjectCode}: ${existingMarksCount} saved mark(s) exist for this subject. ` +
      `Delete those marks first to preserve academic records.`
    );
  }
  return null;
}

export function checkSemesterChangeAllowed(
  subjectCode: string,
  currentSemesterId: number,
  newSemesterId: number,
  existingMarksCount: number
): string | null {
  if (existingMarksCount > 0 && currentSemesterId !== newSemesterId) {
    return (
      `Cannot move subject ${subjectCode} from Semester ${currentSemesterId} to Semester ${newSemesterId}: ` +
      `${existingMarksCount} saved mark(s) exist for this subject. Delete those marks first if you need to reassign its semester.`
    );
  }
  return null;
}

export function checkMaxMarksUpdateAllowed(
  newMaxInternal: number,
  newMaxExternal: number,
  recordedMaxInternal: number,
  recordedMaxExternal: number,
  recordedMaxTotal: number
): string | null {
  if (newMaxInternal < recordedMaxInternal) {
    return `Cannot lower Max CIE to ${newMaxInternal}: existing saved internal marks reach ${recordedMaxInternal}.`;
  }
  if (newMaxExternal < recordedMaxExternal) {
    return `Cannot lower Max SEE to ${newMaxExternal}: existing saved external marks reach ${recordedMaxExternal}.`;
  }
  const newMaxTotal = newMaxInternal + newMaxExternal;
  if (newMaxTotal < recordedMaxTotal) {
    return `Cannot lower Total Max Marks to ${newMaxTotal}: existing saved total marks reach ${recordedMaxTotal}.`;
  }
  return null;
}
