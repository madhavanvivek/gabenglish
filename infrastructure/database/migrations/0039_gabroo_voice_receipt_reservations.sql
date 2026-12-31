-- Serialize voice receipt handoff before invoking the conversation provider.
-- Reservations store only request identifiers and timestamps; no transcript or audio.
ALTER TABLE gabroo_voice_recognition_receipts
  ADD COLUMN reservation_request_id uuid,
  ADD COLUMN reserved_at timestamptz,
  ADD CONSTRAINT gabroo_voice_receipt_reservation_pair_check
    CHECK ((reservation_request_id IS NULL) = (reserved_at IS NULL));

CREATE INDEX gabroo_voice_receipt_reservation_idx
  ON gabroo_voice_recognition_receipts(reservation_request_id)
  WHERE reservation_request_id IS NOT NULL;
