"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.randomService = void 0;
const drand_client_1 = require("drand-client");
const DRAND_CHAIN_HASH = "8990e7a9aaed2ffed73dbd7092123d6f289930540d7651336225dc172e51b2ce";
/**
 * Fetches a verifiable random value from drand (league of entropy).
 * The official client verifies the beacon against the pinned default chain.
 */
exports.randomService = {
    async fetch() {
        const beacon = await (0, drand_client_1.fetchBeacon)((0, drand_client_1.defaultClient)());
        if (!("previous_signature" in beacon) || !beacon.previous_signature) {
            throw new Error("drand returned a beacon without its chained signature");
        }
        return {
            value: BigInt(`0x${beacon.randomness}`),
            source: `drand:${DRAND_CHAIN_HASH}`,
            signature: beacon.signature,
            round: beacon.round,
            randomness: beacon.randomness,
            previousSignature: beacon.previous_signature,
        };
    },
};
