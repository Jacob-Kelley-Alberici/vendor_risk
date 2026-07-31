//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import RayfinClient from "@microsoft/rayfin-client";
import type { OpaqueSession } from "@microsoft/rayfin-auth";
import {
    initEmbeddedAuth as sdkInitEmbeddedAuth,
    type FabricAuthOptions,
} from "@microsoft/rayfin-auth-provider-fabric";
import { getRayfinClient } from "@/lib/rayfin-client";

export interface IAuthService {
    /**
     * Try to acquire a session via the embedded (iframe) Fabric flow
     * without any UI. Returns `null` when not running inside a Fabric
     * iframe — the {@link AuthGate} renders the "not embedded" notice in
     * that case.
     */
    initEmbeddedAuth(): Promise<OpaqueSession | null>;
}

class UnavailableAuthService implements IAuthService {
    constructor(private readonly reason: Error) {}

    async initEmbeddedAuth(): Promise<OpaqueSession | null> {
        throw this.reason;
    }
}

/**
 * Read `VITE_*` env vars and construct the auth service used by the app.
 *
 * Called from the guarded startup component in `main.tsx`. Missing
 * configuration is converted into an unavailable auth service so React
 * can mount and show a safe configuration/authentication state.
 *
 * Required vars:
 * - `VITE_RAYFIN_API_URL` — Rayfin API base URL (e.g. `http://localhost:5168`)
 * - `VITE_RAYFIN_PUBLISHABLE_KEY` — Rayfin publishable key (`pk-...`)
 * - `VITE_FABRIC_WORKSPACE_ID` — Fabric workspace ID
 * - `VITE_FABRIC_ITEM_ID` — Fabric item ID
 * - `VITE_FABRIC_PORTAL_URL` — Fabric portal base URL
 */
export function bootstrapAuth(): IAuthService {
    try {
        const client = getRayfinClient();

        const workspaceId = import.meta.env.VITE_FABRIC_WORKSPACE_ID;
        const projectId = import.meta.env.VITE_FABRIC_ITEM_ID;
        const fabricPortalUrl = import.meta.env.VITE_FABRIC_PORTAL_URL;

        if (!workspaceId || !projectId || !fabricPortalUrl) {
            throw new Error("Missing configuration for Fabric authentication. Ask an administrator to provide the Fabric environment configuration.");
        }

        const fabricOptions: FabricAuthOptions = {
            workspaceId,
            projectId,
            fabricPortalUrl,
            returnOrigin: window.location.origin,
        };

        return new RayfinAuthService(client, fabricOptions);
    } catch (error) {
        return new UnavailableAuthService(error instanceof Error ? error : new Error("Fabric authentication configuration is unavailable."));
    }
}

/**
 * Auth service that wraps the Fabric brokered authentication SDK
 * (`@microsoft/rayfin-auth-provider-fabric`).
 */
class RayfinAuthService implements IAuthService {
    constructor(
        private readonly client: RayfinClient,
        private readonly fabricOptions: FabricAuthOptions,
    ) {}

    async initEmbeddedAuth(): Promise<OpaqueSession | null> {
        return sdkInitEmbeddedAuth(this.client.auth, this.fabricOptions);
    }
}
