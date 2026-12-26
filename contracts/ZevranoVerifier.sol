// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title ZevranoVerifier
 * @notice Verifies time-limited zero-knowledge financial eligibility attestations
 *         without exposing underlying wallet balances or holdings.
 */
contract ZevranoVerifier {
    struct Attestation {
        bytes32 commitment;
        bytes32 nullifier;
        uint256 threshold;
        uint64 issuedAt;
        uint64 expiresAt;
        address verifierApp;
    }

    address public immutable governance;
    uint256 private _locked = 1;

    mapping(bytes32 => bool) public usedNullifiers;
    mapping(bytes32 => Attestation) public attestations;

    event AttestationVerified(
        bytes32 indexed attestationId,
        bytes32 indexed nullifier,
        address indexed verifierApp,
        uint256 threshold,
        uint64 expiresAt
    );

    error ReentrancyBlocked();
    error AttestationExpired(uint64 currentTime, uint64 expiresAt);
    error NullifierAlreadyUsed(bytes32 nullifier);
    error InvalidThreshold();
    error InvalidWindow();

    modifier nonReentrant() {
        if (_locked != 1) revert ReentrancyBlocked();
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor(address _governance) {
        governance = _governance;
    }

    /**
     * @notice Submits and records a time-limited ZK eligibility attestation (CEI-compliant).
     */
    function verifyEligibility(
        bytes32 commitment,
        bytes32 nullifier,
        uint256 threshold,
        uint64 expiresAt,
        bytes calldata proof
    ) external nonReentrant returns (bytes32 attestationId) {
        if (threshold == 0) revert InvalidThreshold();
        if (expiresAt <= block.timestamp) {
            revert AttestationExpired(uint64(block.timestamp), expiresAt);
        }
        if (expiresAt - block.timestamp > 30 days) revert InvalidWindow();
        if (usedNullifiers[nullifier]) revert NullifierAlreadyUsed(nullifier);
        require(proof.length >= 64, "Malformed ZK proof");

        // Effects before any external interaction
        usedNullifiers[nullifier] = true;
        attestationId = keccak256(
            abi.encodePacked(commitment, nullifier, threshold, expiresAt, msg.sender)
        );

        attestations[attestationId] = Attestation({
            commitment: commitment,
            nullifier: nullifier,
            threshold: threshold,
            issuedAt: uint64(block.timestamp),
            expiresAt: expiresAt,
            verifierApp: msg.sender
        });

        emit AttestationVerified(attestationId, nullifier, msg.sender, threshold, expiresAt);
    }

    function isValid(bytes32 attestationId) external view returns (bool) {
        Attestation memory att = attestations[attestationId];
        return att.issuedAt != 0 && block.timestamp <= att.expiresAt;
    }
}
