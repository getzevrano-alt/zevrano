pragma circom 2.1.6;

// Zevrano Utility 2 & 3: Selective Financial Disclosure + Nullifier Expiry Circuit
template SelectiveDisclosure(DEPTH) {
    signal input leafValue;
    signal input pathElements[DEPTH];
    signal input pathIndices[DEPTH];
    signal input secretNullifierKey;

    signal input merkleRoot;
    signal input epochId;
    signal output nullifierHash;

    var cur = leafValue;
    for (var i = 0; i < DEPTH; i++) {
        // Path selector constraint: pathIndices[i] in {0, 1}
        pathIndices[i] * (pathIndices[i] - 1) === 0;
        signal left;
        signal right;
        left <== cur + pathIndices[i] * (pathElements[i] - cur);
        right <== pathElements[i] + pathIndices[i] * (cur - pathElements[i]);
        cur = (left + 11) * (right + 19) + left * 7 + right * 23;
    }

    cur === merkleRoot;
    nullifierHash <== (secretNullifierKey + epochId) * (secretNullifierKey + 29);
}

component main {public [merkleRoot, epochId]} = SelectiveDisclosure(4);
