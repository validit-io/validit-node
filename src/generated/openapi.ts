// Gerado do contrato da API da validit (openapi-typescript). Não edite à mão.

export interface paths {
    "/v1/flows": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Flows of the caller's environment. */
        get: operations["listFlows"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/flows/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A flow with its draft and ETag. */
        get: operations["getFlow"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/flows/{id}/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Published versions, newest first. */
        get: operations["listFlowVersions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/sandbox/flows/{id}/draft:simulate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Walk the draft with a preset sandbox scenario and no detector; nothing is stored or billed. */
        post: operations["simulateFlowDraft"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/verifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List verifications, newest first (secret key with `verifications:read`, console session or personal token). */
        get: operations["listVerifications"];
        put?: never;
        /**
         * Create a verification. In the sandbox, `sandbox_scenario` picks the outcome and no detector runs.
         * @description An Idempotency-Key that starts with `sumsub:`, `keyed:`, `compat_` or `representative:` is refused (`idempotency_key_reserved`), here and in the compatible APIs; the server writes those names.
         */
        post: operations["createVerification"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/verifications/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read a verification (secret key with `verifications:read`, console session or personal token). */
        get: operations["getVerification"];
        put?: never;
        post?: never;
        /** Erase a verification's media and personal fields now (data-subject request); the decision record without personal data stays. Emits `verification.purged`. */
        delete: operations["deleteVerification"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/verifications/{id}/media": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Upload a document file for one node side; file forensics run in a sandbox before anything is kept.
         * @description JPEG, PNG, PDF and still HEIC up to 15 MB and 40 megapixels. A refused file answers 422 with a `file.*` code.
         *     When the last uploadable side arrives the verification is submitted.
         */
        post: operations["uploadVerificationMedia"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export interface webhooks {
    "company.changed": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** The periodic check of a watched company found that its public registry changed (opt-in; see PUT /v1/companies/{cnpj}/watch). */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["CompanyChangedEvent"];
                };
            };
            responses: {
                /** @description Acknowledged. */
                "2XX": {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "verification.created": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** A verification was created. */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["WebhookEvent"];
                };
            };
            responses: {
                /** @description Acknowledged. */
                "2XX": {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "verification.decided": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** A verification reached approved, declined or resubmission_requested. */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["WebhookEvent"];
                };
            };
            responses: {
                /** @description Any 2xx acknowledges; 410 disables the endpoint; anything else is retried for about three days. */
                "2XX": {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "verification.review_required": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** A verification waits for an analyst. */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["WebhookEvent"];
                };
            };
            responses: {
                /** @description Acknowledged. */
                "2XX": {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export interface components {
    schemas: {
        Check: {
            codes?: string[];
            /** @description Non-personal facts of the check, such as `qr_present`; for the signed code of a new identity card (CIN) or of a driving licence (CNH), `qr_format` (`cin` or `cnh`), `qr_signature` (`valid`, `invalid`, `out_of_period`, or `unconfirmed` for older licences whose key we have not confirmed on a real card) and `qr_cpf_matches`/`qr_birth_matches`/`qr_number_matches` (`yes` or `no`), observed only: they change no status and add no reason. And `expiry` (a date or `indefinite`). Keys that start with `shadow.` are internal measurements and are never answered. `document_pixel` adds `score`, `signals`, `fields` (identity fields under a flagged region), `skipped` (`signal:why`), and `media_id` with `heatmap=available` when a heat map can be read. */
            fields?: {
                [key: string]: string;
            };
            model_version?: string;
            node_id: string;
            /** @description Raster areas a pixel-forensics check flagged, in pixels of the stored raster. */
            regions?: components["schemas"]["TamperRegion"][];
            scope?: string;
            /** @enum {string} */
            status: "passed" | "failed" | "inconclusive" | "not_run";
            type: string;
        };
        /** @description The company.changed webhook. It names the company and the fields that changed, never their values (a partner's name, or the name and address of a sole proprietor, are personal data); read them with GET /v1/companies/{cnpj}/watch/changes. */
        CompanyChangedEvent: {
            data: {
                changes: {
                    field: components["schemas"]["CompanyChangeField"];
                    /** @enum {string} */
                    kind: "changed" | "added" | "removed";
                }[];
                cnpj: string;
                /** Format: date-time */
                detected_at: string;
                /**
                 * Format: uuid
                 * @description The change event (its id in GET /v1/companies/{cnpj}/watch/changes).
                 */
                event_id: string;
                reference_month?: string;
                simulated: boolean;
                source: string;
                /** Format: uuid */
                watch_id: string;
            };
            /** Format: date-time */
            timestamp: string;
            /** @enum {string} */
            type: "company.changed";
        };
        /** @enum {string} */
        CompanyChangeField: "status" | "legal_name" | "trade_name" | "address" | "main_activity" | "secondary_activity" | "share_capital" | "legal_nature" | "size" | "partner" | "partner_role" | "signal";
        CreateVerificationRequest: {
            expected_details?: components["schemas"]["ExpectedDetails"];
            /**
             * Format: int64
             * @description Seconds; default 7 days.
             */
            expires_in?: number;
            external_user_id?: string;
            /**
             * Format: uuid
             * @description A published flow; the verification is pinned to flow_version, else to the rollout choice or the latest version. Not together with steps.
             */
            flow_id?: string;
            flow_version?: number;
            metadata?: {
                [key: string]: string;
            };
            sandbox_scenario?: components["schemas"]["SandboxScenario"];
            /** @description Inline linear flow; absent means document front and back by live capture, then a selfie. */
            steps?: components["schemas"]["Step"][];
        };
        /**
         * @description Contact data the company holds about the person. Checked (format, throw-away e-mail domain, whether the domain receives e-mail,
         *     whether the postal code exists in the stated state, the same contact declared for another CPF) and compared with the fraud list.
         *     Stored encrypted, never sent in webhooks. Only the e-mail domain and the postal code are sent to public lookup sources.
         */
        DeclaredContact: {
            address_number?: string;
            email?: string;
            /** @description Brazilian numbers with area code, or international ones starting with `+`. */
            phone?: string;
            /** @description Brazilian postal code (CEP). */
            postal_code?: string;
            /** @description Two-letter state, compared with the postal code's. */
            state?: string;
        };
        /**
         * @description aml.* events and company.changed are opt-in: an endpoint without an event list does not receive them.
         * @enum {string}
         */
        EventType: "verification.created" | "verification.decided" | "verification.review_required" | "verification.abandoned" | "verification.handoff_claimed" | "verification.overridden" | "verification.purged" | "verification.expired" | "consent.recorded" | "consent.denied" | "aml.alert.created" | "aml.case.closed" | "aml.screening.match" | "company.changed";
        /** @description Declared identity fields compared with the document; stored encrypted, never sent in webhooks. */
        ExpectedDetails: {
            /** Format: date */
            birth_date?: string;
            contact?: components["schemas"]["DeclaredContact"];
            cpf?: string;
            name?: string;
        };
        /** @description Fields read from the document in their exact OCR form. The CPF result means well formed and consistent with the document, never checked against a registry. */
        Extracted: {
            address?: components["schemas"]["ProofAddress"];
            birth_date?: string;
            /** @description Driving licence: the licence category (A, B, AB...). */
            category?: string;
            cpf?: string;
            /** @description Brazilian documents (CNH registration number); empty on a passport or a foreign identity card. */
            document_number?: string;
            /** @description Fields an analyst corrected; their values are no longer the OCR's. */
            edited?: string[];
            expiry?: string;
            /** @description Driving licence: DD/MM/YYYY of the first licence. */
            first_licence?: string;
            /** @description DD/MM/YYYY: the issue date printed on the document. */
            issue_date?: string;
            /** @description Passports and foreign identity cards: ICAO 9303 three-letter code of the issuing state. */
            issuing_country?: string;
            name?: string;
            /** @description Passports and foreign identity cards: ICAO 9303 three-letter code (e.g. PRT, USA, D for Germany). */
            nationality?: string;
            /** @description Passports and foreign identity cards: the document number from the machine readable zone. */
            passport_number?: string;
            /** @description Driving licence: the issuing body and UF of that identity number, as read ("SSP CE"). */
            registry_issuer?: string;
            /** @description The identity number printed on the document (the RG under "REGISTRO GERAL", or the one a driving licence prints under "DOC. IDENTIDADE"), as read. */
            registry_number?: string;
            /** @description Brazilian documents: the UF that issued the document, as printed. */
            state?: string;
        };
        Flow: {
            /** Format: date-time */
            created_at: string;
            /** @description What the flow is for, written by its team; absent when empty. */
            description?: string;
            draft: components["schemas"]["FlowDocument"];
            /** @description Send as If-Match when saving the draft. */
            draft_etag: string;
            /** @enum {string} */
            environment: "sandbox" | "production";
            /** Format: uuid */
            id: string;
            /** @description 0 when nothing is published. */
            latest_version: number;
            name: string;
            rollout?: {
                candidate_version: number;
                percent: number;
                stable_version: number;
            };
            /** Format: date-time */
            updated_at: string;
        };
        FlowDocument: {
            nodes: components["schemas"]["FlowNode"][];
            /** @enum {string} */
            schema: "kyc.flow/v1";
        };
        /** @description One node. Types are closed - document, selfie, review (a person of the team decides; `review_when` says which cases), pep_screening, sanctions_screening, branch (waits for a server check of an earlier document, selfie, pep_screening or sanctions_screening node, first matching case wins, `else` is mandatory), retry_step (asks for one more capture of an earlier `target` node), decide_by_policy (the single last node), address_proof, selfie_document (one live photo of the person holding the front of the document beside the face). `next` names the following node; absent means the next in the list. `position` is canvas layout only. */
        FlowNode: {
            /** @description Branch only. Each case reads one check of the latest accepted capture of `node` (document - live_capture, file_forensics, document_recapture, document_pixel, document_expiry, cpf_consistency, birth_date, provenance; selfie - live_capture, face_match, liveness; pep_screening - pep_screening; sanctions_screening - sanctions_screening). A check the node does not produce is refused as branch_check_not_for_node; a screening node is read only after a document node. Inconclusive results read as not_run. */
            cases?: {
                /** @enum {string} */
                check: "live_capture" | "file_forensics" | "document_recapture" | "document_pixel" | "document_expiry" | "cpf_consistency" | "birth_date" | "provenance" | "face_match" | "liveness" | "pep_screening" | "sanctions_screening";
                next: string;
                node: string;
                /** @enum {string} */
                status: "passed" | "failed" | "not_run";
            }[];
            /** @description For selfie nodes; face_match needs liveness on the same node. */
            checks?: ("liveness" | "face_match")[];
            /** @description Accepted documents. `passport` (any country, ICAO 9303 machine readable zone on the data page) has a single side: a step that accepts it takes `sides: [front]`, the data page. `id_card` (identity card or residence permit of another country with an ICAO 9303 TD1 or TD2 machine readable zone, on the back) takes no other document type and `sides: [front, back]`. */
            document_types?: ("cnh" | "rg" | "cin" | "passport" | "id_card")[];
            /** @description Branch only; the node taken when no case matches. */
            else?: string;
            id: string;
            /**
             * @description document only, on a step that accepts `cnh` or `cin` and takes the back side. `optional` (default): when the issuer's signature over the document's data holds (the signed QR code of the CNH or the CIN, or the traffic department's signature over the PDF of the digital CNH), the check `document_signature` says so. `required`: a document whose signature is missing, does not hold or signs other data goes to review; nobody is declined for it. The signature proves the document was issued with that data, not the situation of the CPF or of the licence today.
             * @enum {string}
             */
            issuer_signature?: "optional" | "required";
            /** @description address_proof only: how old the bill may be, in days (default 90). An older one goes to review. */
            max_age_days?: number;
            next?: string;
            position?: {
                x?: number;
                y?: number;
            };
            /**
             * @description review only. `doubt` (default): who passes everything is approved; what fails or stays in doubt waits for the team, and a case the policy would decline is held for a person. `always`: approvals wait for the team too. A capture that has to be sent again is asked again either way.
             * @enum {string}
             */
            review_when?: "doubt" | "always";
            sides?: ("front" | "back")[];
            /** @description Document nodes: how each side may be sent. `[live]` camera only; `[live, upload]` camera or file, the person chooses (one of them satisfies the side); `[upload]` file only. A selfie is always live. */
            sources?: ("live" | "upload")[];
            /** @description retry_step only; an earlier document or selfie node. */
            target?: string;
            /** @enum {string} */
            type: "document" | "selfie" | "review" | "pep_screening" | "sanctions_screening" | "branch" | "retry_step" | "decide_by_policy" | "address_proof" | "selfie_document";
        };
        FlowProblem: {
            code: string;
            detail: string;
            /** @description JSON Pointer into the flow document. */
            pointer: string;
        };
        FlowRef: {
            /** @description Null for an inline flow. */
            id: string | null;
            /** @description Name of the stored flow, on single reads. */
            name?: string;
            path: string[];
            version: number;
        };
        FlowSimulation: {
            path: string[];
            reasons: components["schemas"]["Reason"][];
            status: components["schemas"]["VerificationStatusValue"];
        };
        FlowVersion: {
            document: components["schemas"]["FlowDocument"];
            /** Format: uuid */
            flow_id: string;
            /** @description SHA-256 of the canonical JSON; equal documents have equal hashes however they were written. */
            hash: string;
            /** Format: date-time */
            published_at: string;
            published_by: string;
            version: number;
        };
        GateItem: {
            detail?: string;
            /** @description terms_accepted, privacy_url, cnpj_valid (or registration_number for a company registered outside Brazil), capture_origins, webhook_acknowledged, analyst_with_2fa, legal_representative_verified, platform_open. */
            item: string;
            passed: boolean;
        };
        Media: {
            accepted: boolean;
            codes: string[];
            /** Format: date-time */
            created_at: string;
            /** Format: uuid */
            id: string;
            media_type: string;
            node_id: string;
            side: string;
            /** @enum {string} */
            source: "upload" | "live";
        };
        Problem: {
            /** @description Stable machine-readable code; clients must accept unknown values. */
            code: string;
            detail?: string;
            /** @description Present on 422 `flow_invalid`. */
            errors?: components["schemas"]["FlowProblem"][];
            /** @description Present on 422 `go_live_gate_failed`. */
            items?: components["schemas"]["GateItem"][];
            /** @description Present on 422 `chat_message_blocked`, the kinds the filter found (cpf, cnpj, card, key, webhook_secret, session, password, second_factor_code). */
            kinds?: string[];
            request_id?: string;
            status: number;
            title: string;
            type: string;
        };
        /** @description The address read from the proof of address, as printed (without accents). Reading it does not prove the person lives there. */
        ProofAddress: {
            city?: string;
            /** @description emission, reference or due. */
            date_source?: string;
            /** @description YYYY-MM-DD, the date the age is counted from. */
            issued_on?: string;
            /** @description Kind of bill: energy, water, gas, telecom, card_or_bank, condominium, property_tax or other_bill; accept unknown values. */
            issuer?: string;
            number?: string;
            /** @description Eight digits. */
            postal_code: string;
            state?: string;
            street?: string;
        };
        Reason: {
            /** @description Dotted catalogue code; accept unknown values. */
            code: string;
            retryable: boolean;
            /** @enum {string} */
            severity: "decline" | "retry" | "review" | "info";
            /** @description Safe to show the end user. */
            user_message_key: string;
        };
        Requirement: {
            /** @description Document steps only; the documents the step accepts. */
            document_types?: ("cnh" | "rg" | "cin" | "passport" | "id_card")[];
            /** @description address_proof requirements only: how recent the bill has to be, in days. */
            max_age_days?: number;
            node_id: string;
            /** @description Present and true when a file may be sent instead of the camera capture; the person chooses and either one satisfies the requirement. */
            or_upload?: boolean;
            side?: string;
            /** @enum {string} */
            source: "upload" | "live";
            type: string;
        };
        /** @enum {string} */
        SandboxScenario: "approved" | "declined" | "review" | "resubmission_requested";
        Step: {
            /** @description Accepted documents. `passport` (any country, ICAO 9303 machine readable zone on the data page) has a single side: a step that accepts it takes `sides: [front]`, the data page. `id_card` (identity card or residence permit of another country with an ICAO 9303 TD1 or TD2 machine readable zone, on the back) takes no other document type and `sides: [front, back]`. */
            document_types?: ("cnh" | "rg" | "cin" | "passport" | "id_card")[];
            /**
             * @description document only, on a step that accepts `cnh` or `cin` and takes the back side. `optional` (default): when the issuer's signature over the document's data holds (the signed QR code of the CNH or the CIN, or the traffic department's signature over the PDF of the digital CNH), the check `document_signature` says so. `required`: a document whose signature is missing, does not hold or signs other data goes to review; nobody is declined for it. The signature proves the document was issued with that data, not the situation of the CPF or of the licence today.
             * @enum {string}
             */
            issuer_signature?: "optional" | "required";
            /** @description address_proof only: how old the bill may be, in days (default 90). */
            max_age_days?: number;
            /**
             * @description review only: `doubt` (default) sends the team what fails or stays in doubt, `always` sends approvals too.
             * @enum {string}
             */
            review_when?: "doubt" | "always";
            sides?: ("front" | "back")[];
            /** @description Document steps: `[live]` camera only; `[live, upload]` camera or file, the person chooses; `[upload]` file only. A selfie is always live. */
            sources?: ("live" | "upload")[];
            /**
             * @description Inline steps take document, selfie, review, pep_screening, sanctions_screening, address_proof or selfie_document; branch and retry_step come only from stored flows. selfie_document asks for one live photo of the person holding the front of their document beside the face; the person's face is compared with the flow's selfie (or, without one, with the document's portrait) and the photo has to show the document's portrait. It never declines: a photo that fails goes to review. address_proof asks for a utility, telephone or card bill (a photo or a PDF, as `sources` says) and checks the holder's name against the declared or document name, the postal code, the declared address and the age of the bill.
             * @enum {string}
             */
            type: "document" | "selfie" | "review" | "pep_screening" | "sanctions_screening" | "branch" | "retry_step" | "address_proof" | "selfie_document";
        };
        TamperRegion: {
            /** @description Identity field the region covers: name, cpf, birth_date, document_number or expiry. */
            field?: string;
            height: number;
            /** @description Signal score over its threshold; 1 or more is suspicious. */
            score: number;
            /** @enum {string} */
            signal: "jpeg_double" | "ela" | "noise" | "copy_move" | "text_overlay";
            width: number;
            x: number;
            y: number;
        };
        TimelineEntry: {
            actor?: string;
            /** Format: date-time */
            at: string;
            /** @enum {string} */
            kind: "event" | "audit";
            name: string;
        };
        UploadResult: {
            accepted: boolean;
            codes: string[];
            /** Format: uuid */
            media_id: string;
            next?: components["schemas"]["Requirement"];
            submitted: boolean;
        };
        Verification: {
            /**
             * @description Web capture has no platform attestation; a liveness result never implies injection assurance.
             * @enum {string}
             */
            attestation: "none" | "platform";
            /** @description Hosted capture link; returned by create and its replays only. */
            capture_url?: string;
            /**
             * @description Capture path; v1 is always web.
             * @enum {string}
             */
            channel: "web" | "native";
            checks: components["schemas"]["Check"][];
            /** Format: date-time */
            created_at: string;
            /** Format: date-time */
            decided_at?: string;
            /** @description What the buyer declared, not verified; on single reads only. */
            declared_details?: {
                [key: string]: string;
            };
            /** Format: date-time */
            expires_at: string;
            external_user_id?: string;
            extracted?: components["schemas"]["Extracted"];
            flow: components["schemas"]["FlowRef"];
            /** @description True when capture moved to another device by QR. */
            handoff: boolean;
            /** Format: uuid */
            id: string;
            media: components["schemas"]["Media"][];
            metadata: {
                [key: string]: string;
            };
            policy_version?: string;
            /**
             * Format: date-time
             * @description Media and personal fields were erased at this time.
             */
            purged_at?: string;
            reasons: components["schemas"]["Reason"][];
            sandbox_scenario?: components["schemas"]["SandboxScenario"];
            /** @description Brazilian UF of the document when read, else a CPF fiscal region. */
            state?: string;
            /** @enum {string} */
            state_basis?: "document" | "cpf_region";
            /** @enum {string} */
            status: "pending" | "processing" | "approved" | "declined" | "review" | "resubmission_requested" | "expired" | "abandoned";
            steps: components["schemas"]["Step"][];
            /** @description Events and audit entries in time order; on single reads only. */
            timeline?: components["schemas"]["TimelineEntry"][];
        };
        VerificationPage: {
            data: components["schemas"]["VerificationSummary"][];
            next_cursor?: string;
        };
        /** @enum {string} */
        VerificationStatusValue: "pending" | "processing" | "approved" | "declined" | "review" | "resubmission_requested" | "expired" | "abandoned";
        VerificationSummary: {
            /** Format: date-time */
            created_at: string;
            /** Format: date-time */
            decided_at?: string;
            external_user_id?: string;
            /** Format: uuid */
            id: string;
            reason_codes: string[];
            status: components["schemas"]["VerificationStatusValue"];
        };
        WebhookEvent: {
            data: {
                external_user_id?: string;
                flow: components["schemas"]["FlowRef"];
                /** Format: uuid */
                id: string;
                metadata?: {
                    [key: string]: string;
                };
                policy_version?: string;
                reasons: components["schemas"]["Reason"][];
                status: string;
            };
            /** Format: date-time */
            timestamp: string;
            type: components["schemas"]["EventType"];
        };
    };
    responses: {
        /** @description An RFC 9457 problem document. */
        Problem: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
    };
    parameters: {
        Cursor: string;
        IdempotencyKey: string;
        Limit: number;
    };
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    listFlows: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Flows. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Flow"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getFlow: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The flow. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Flow"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listFlowVersions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Versions. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["FlowVersion"][];
                    };
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    simulateFlowDraft: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    sandbox_scenario?: components["schemas"]["SandboxScenario"];
                };
            };
        };
        responses: {
            /** @description The simulated outcome. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FlowSimulation"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    listVerifications: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["Cursor"];
                /** @description Created at or after. */
                from?: string;
                limit?: components["parameters"]["Limit"];
                /** @description Id prefix or external user id contains. */
                q?: string;
                /** @description Only verifications carrying this reason code. */
                reason?: string;
                status?: components["schemas"]["VerificationStatusValue"];
                /** @description Created before. */
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description A page of summaries. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["VerificationPage"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    createVerification: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateVerificationRequest"];
            };
        };
        responses: {
            /** @description Created, or the original verification for a replayed Idempotency-Key (remembered for 30 days). */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Verification"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    getVerification: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The verification. */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Verification"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
    deleteVerification: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Erased. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            default: components["responses"]["Problem"];
        };
    };
    uploadVerificationMedia: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                    node_id: string;
                    /** @enum {string} */
                    side: "front" | "back";
                };
            };
        };
        responses: {
            /** @description Kept, possibly with review codes. */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UploadResult"];
                };
            };
            default: components["responses"]["Problem"];
        };
    };
}
