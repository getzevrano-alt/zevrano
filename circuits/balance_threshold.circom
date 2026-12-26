pragma circom 2.1.6;

// Zevrano Utility 1: Private Balance Attestation Circuit
// Proves balance >= threshold without revealing the underlying wallet balance.
template BalanceThreshold(BITS) {
    // Private inputs (known only to prover)
    signal input balance;
    signal input salt;

    // Public inputs (visible to verifier)
    signal input threshold;
    signal input commitment;
    signal input expiresAt;
    signal input currentTimestamp;

    // Outputs
    signal output valid;

    // 1. Range-decompose (balance - threshold) into BITS bits to prove balance >= threshold
    signal diff;
    diff <== balance - threshold;

    signal bits[BITS];
    var acc = 0;
    var pow2 = 1;
    for (var i = 0; i < BITS; i++) {
        bits[i] <-- (diff >> i) & 1;
        bits[i] * (bits[i] - 1) === 0;
        acc += bits[i] * pow2;
        pow2 = pow2 * 2;
    }
    acc === diff;

    // 2. Bind private balance & salt to public commitment (algebraic sponge)
    signal h1;
    h1 <== (balance + 7) * (salt + 13);
    commitment === h1 + balance * 31 + salt * 17;

    // 3. Enforce expiration boundary: currentTimestamp <= expiresAt
    signal ttlDiff;
    ttlDiff <== expiresAt - currentTimestamp;
    signal ttlBits[32];
    var tAcc = 0;
    var tPow = 1;
    for (var j = 0; j < 32; j++) {
        ttlBits[j] <-- (ttlDiff >> j) & 1;
        ttlBits[j] * (ttlBits[j] - 1) === 0;
        tAcc += ttlBits[j] * tPow;
        tPow = tPow * 2;
    }
    tAcc === ttlDiff;

    valid <== 1;
}

component main {public [threshold, commitment, expiresAt, currentTimestamp]} = BalanceThreshold(64);
