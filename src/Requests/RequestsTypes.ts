export type OperatingAccount = {
  instanceId: string;
  userId: string;
  deviceId: string;
  label: string;
  endpoint: string;
  canReceiveEncrypted: boolean;
};

export type JoinedRoom = {roomId: string; name: string; encrypted: boolean};
export type RoomInbox = {
  id: string;
  label: string;
  roomId: string;
  roomName: string;
  serverLabel: string;
  instanceId: string;
  userId: string;
  deviceId: string;
  enabled: boolean;
  state: string;
  error: string | null;
  hasPending: boolean;
};

export type RequestRow = {
  id: string;
  inboxId: string;
  inboxLabel: string;
  state: string;
  receivedAt: string;
  sourceChanged?: boolean;
  source: {sender: string; roomId: string; uri: string; at: number};
  command: {payload: {summary: string; details: string}};
  objectVersion?: {objectId: string; objectRevision: number};
  status?: {request_state: string; request_version: number; checkedAt: string; case_id: string | null};
};

export type IntakeReview = {
  id: string;
  kind: "room" | "enable" | "migration";
  title: string;
  roomName: string;
  endpoint: string;
  userId: string;
  deviceId: string;
  mode?: "create" | "reuse";
  inboxId?: string;
  expiresAt: number;
  permissions: string[];
  excluded: string[];
  authority: string;
  applyLabel: string;
  software?: {reuse: boolean; source: string; destination: string; downloadBytes: number; requiredFreeBytes: number};
};

export type InboxOperation = {
  id: string;
  kind: string;
  state: string;
  error?: string;
  roomId?: string;
  inboxId?: string;
  instanceId: string;
  label: string;
};

export type RequestsModel = {
  accounts: OperatingAccount[];
  inboxes: RoomInbox[];
  records: RequestRow[];
  review: IntakeReview | null;
  legacy: {required: boolean; enabled: boolean; roomName: string; recordCount: number} | null;
  operations: InboxOperation[];
  hasMore: boolean;
};

export type InboxDraft = {
  panel: "auto" | "add" | "configure";
  mode: "create" | "reuse";
  name: string;
  roomId: string;
  instanceId: string;
  inboxId: string;
  includeOwnMessages: boolean;
  recoveryOperationId: string;
};

export const newInboxDraft: InboxDraft = {
  panel: "auto", mode: "create", name: "Requests", roomId: "", instanceId: "", inboxId: "",
  includeOwnMessages: false, recoveryOperationId: ""
};

export type InboxAction =
  | {operation: "review-room"; instanceId: string; mode: "create" | "reuse"; name: string; roomId: string; encrypted: boolean; recoveryOperationId?: string}
  | {operation: "review-enable"; inboxId: string; instanceId: string; includeOwnMessages: boolean}
  | {operation: "apply-review" | "cancel-review"; reviewId: string}
  | {operation: "pause" | "check"; inboxId: string}
  | {operation: "request-state"; id: string}
  | {operation: "pause-legacy" | "review-migration"};

export type RoomOptions = {instanceId: string; rooms: JoinedRoom[]; complete: boolean};

export function uncertainRoom(operation: InboxOperation) {
  return operation.kind === "room" && (operation.state === "unknown" || operation.state === "applying");
}

export function operatingAccount(model: RequestsModel, draft: InboxDraft) {
  const inbox = model.inboxes.find(item => item.id === draft.inboxId);
  const id = draft.instanceId || inbox?.instanceId;
  return id ? model.accounts.find(account => account.instanceId === id) : model.accounts[0];
}

const messages: Record<string, string> = {
  intake_enable_incomplete: "Receiving setup was interrupted. Pause this inbox and review receiving again.",
  intake_encrypted_session_unsupported: "Encrypted receiving needs a Hub-owned Matrix device. Sign in to Matrix with your password on this Hub.",
  intake_waiting_for_room_key: "Waiting for this room’s encryption key. Verify the Hub device and share the room key in Matrix.",
  intake_room_creation_uncertain: "The room creation outcome is unknown. Use the retained operation to recover a known joined room.",
  intake_review_expired: "This review expired or was replaced. Review your choices again.",
  intake_review_changed: "The reviewed setup changed. Review the current choices again.",
  intake_pending_requires_original_operator: "Pending requests need the original operating account and device.",
  intake_account_changed: "The operating account or device changed. Pause this inbox and review the account before resuming.",
  intake_policy_reconciliation_required: "The receiver policy differs from the saved setup. Pause this inbox and review receiving again.",
  intake_message_too_large: "Receiving stopped at a message over the Service limit of 16,384 characters.",
  intake_request_not_found: "Current Service state is unavailable for this receipt.",
  intake_unavailable: "The Hub could not read the current Requests state.",
  request_room_already_bound: "This room already has an inbox. Select it in the inbox list."
};
export function requestMessage(code: string) {
  return messages[code] || code.replaceAll("_", " ");
}
