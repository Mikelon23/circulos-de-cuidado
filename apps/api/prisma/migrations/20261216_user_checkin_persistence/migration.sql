ALTER TABLE "usuarios"
ADD COLUMN "email_verification_token" VARCHAR(255);

CREATE UNIQUE INDEX "usuarios_email_verification_token_key"
ON "usuarios"("email_verification_token");

CREATE UNIQUE INDEX "usuarios_oauth_provider_oauth_id_key"
ON "usuarios"("oauth_provider", "oauth_id");

ALTER TABLE "check_ins_emocionales"
ADD COLUMN "emoji" VARCHAR(32),
ADD COLUMN "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW();
