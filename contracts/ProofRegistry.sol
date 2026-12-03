// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title ProofRegistry
/// @notice Stores file fingerprints and public delivery metadata on an EVM chain.
/// @dev The file itself is never uploaded. Only its SHA-256 digest is recorded.
contract ProofRegistry {
    struct Proof {
        address issuer;
        uint64 createdAt;
        string projectName;
        string label;
        bool exists;
    }

    mapping(bytes32 => Proof) private proofs;
    uint256 public totalProofs;

    event ProofRecorded(
        bytes32 indexed fileHash,
        address indexed issuer,
        uint64 createdAt,
        string projectName,
        string label
    );

    error EmptyFileHash();
    error DuplicateProof(bytes32 fileHash);
    error InvalidProjectName();
    error InvalidLabel();

    function recordProof(
        bytes32 fileHash,
        string calldata projectName,
        string calldata label
    ) external {
        if (fileHash == bytes32(0)) revert EmptyFileHash();
        if (proofs[fileHash].exists) revert DuplicateProof(fileHash);
        if (bytes(projectName).length == 0 || bytes(projectName).length > 96) {
            revert InvalidProjectName();
        }
        if (bytes(label).length == 0 || bytes(label).length > 160) {
            revert InvalidLabel();
        }

        uint64 createdAt = uint64(block.timestamp);
        proofs[fileHash] = Proof({
            issuer: msg.sender,
            createdAt: createdAt,
            projectName: projectName,
            label: label,
            exists: true
        });
        totalProofs += 1;

        emit ProofRecorded(fileHash, msg.sender, createdAt, projectName, label);
    }

    function verifyProof(bytes32 fileHash)
        external
        view
        returns (
            bool exists,
            address issuer,
            uint64 createdAt,
            string memory projectName,
            string memory label
        )
    {
        Proof storage proof = proofs[fileHash];
        return (
            proof.exists,
            proof.issuer,
            proof.createdAt,
            proof.projectName,
            proof.label
        );
    }
}
