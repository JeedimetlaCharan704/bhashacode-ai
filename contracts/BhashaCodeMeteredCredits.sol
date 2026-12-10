// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title BhashaCodeMeteredCredits
 * @notice Peer-to-peer, zero-hidden-fee metered token settlement contract for BhashaCode AI on Base Sepolia (Chain ID: 84532).
 * @dev Eliminates opaque centralized token deductions by requiring EIP-712 user signatures and direct 100% peer-to-peer transfers.
 */
contract BhashaCodeMeteredCredits {
    bytes32 public constant DOMAIN_TYPEHASH = keccak256(
        "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"
    );

    bytes32 public constant USAGE_TYPEHASH = keccak256(
        "UsageSettlement(address user,address peerRecipient,uint256 tokensUsed,uint256 amountWei,uint256 nonce,uint256 deadline)"
    );

    bytes32 public immutable DOMAIN_SEPARATOR;
    uint256 public constant HIDDEN_PLATFORM_CUT_BPS = 0; // Strictly 0% hidden fee

    mapping(address => uint256) public prepaidBalances;
    mapping(address => mapping(uint256 => bool)) public usedNonces;

    event CreditsDeposited(address indexed user, uint256 amountWei, uint256 timestamp);
    event PeerTokenSettled(
        address indexed user,
        address indexed peerRecipient,
        uint256 tokensUsed,
        uint256 amountWei,
        uint256 nonce,
        uint256 timestamp
    );

    constructor() {
        DOMAIN_SEPARATOR = keccak256(
            abi.encode(
                DOMAIN_TYPEHASH,
                keccak256(bytes("BhashaCodeCredits")),
                keccak256(bytes("1")),
                block.chainid,
                address(this)
            )
        );
    }

    function depositCredits() external payable {
        require(msg.value > 0, "Deposit must be positive");
        prepaidBalances[msg.sender] += msg.value;
        emit CreditsDeposited(msg.sender, msg.value, block.timestamp);
    }

    function settleUsageP2P(
        address user,
        address payable peerRecipient,
        uint256 tokensUsed,
        uint256 amountWei,
        uint256 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external returns (bool) {
        require(block.timestamp <= deadline, "Settlement intent expired");
        require(!usedNonces[user][nonce], "Nonce already consumed");
        require(peerRecipient != address(0) && peerRecipient != user, "Invalid P2P recipient");
        require(prepaidBalances[user] >= amountWei, "Insufficient prepaid credits");

        bytes32 structHash = keccak256(
            abi.encode(USAGE_TYPEHASH, user, peerRecipient, tokensUsed, amountWei, nonce, deadline)
        );
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, structHash));
        require(recoverSigner(digest, signature) == user, "Invalid EIP-712 user signature");

        usedNonces[user][nonce] = true;
        prepaidBalances[user] -= amountWei;

        (bool sent, ) = peerRecipient.call{value: amountWei}("");
        require(sent, "Direct P2P transfer failed");

        emit PeerTokenSettled(user, peerRecipient, tokensUsed, amountWei, nonce, block.timestamp);
        return true;
    }

    function peerTransferDirect(address payable peerRecipient, uint256 tokensUsed) external payable {
        require(msg.value > 0, "Send positive value");
        require(peerRecipient != address(0), "Invalid recipient");
        (bool sent, ) = peerRecipient.call{value: msg.value}("");
        require(sent, "P2P transfer failed");
        emit PeerTokenSettled(msg.sender, peerRecipient, tokensUsed, msg.value, block.number, block.timestamp);
    }

    function recoverSigner(bytes32 digest, bytes memory signature) internal pure returns (address) {
        require(signature.length == 65, "Invalid signature length");
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := mload(add(signature, 32))
            s := mload(add(signature, 64))
            v := byte(0, mload(add(signature, 96)))
        }
        if (v < 27) v += 27;
        require(v == 27 || v == 28, "Invalid v");
        return ecrecover(digest, v, r, s);
    }
}
