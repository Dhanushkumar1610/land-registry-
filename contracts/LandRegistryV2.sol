// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract LandRegistryV2 {

    address public admin;

    constructor() {
        admin = msg.sender;
        authorizedRegistrars[msg.sender] = true;
    }

    // -------- Registrar Authorization --------
    mapping(address => bool) public authorizedRegistrars;

    function addRegistrar(address reg) public {
        require(msg.sender == admin, "Only admin");
        authorizedRegistrars[reg] = true;
    }

    function removeRegistrar(address reg) public {
        require(msg.sender == admin, "Only admin");
        authorizedRegistrars[reg] = false;
    }

    // -------- District → Taluk → Village --------
    struct LocationInfo {
        string district;
        string taluk;
        string village;
        string fullLocation;
    }

    // -------- Property Data --------
    struct Property {
        uint256 pid;
        LocationInfo location;
        string owner;
        string ipfsHash;
        string docProofHash;
        string encryptedTxHash;
        uint256 timestamp;
        uint256 previousTx;
        address registrar;
    }

    mapping(uint256 => uint256[]) public history;
    mapping(uint256 => Property) public blocks;

    uint256 public blockCount = 1;

    // -------- Genesis Block --------
    function createGenesis() public {
        require(msg.sender == admin, "Only admin");

        LocationInfo memory loc = LocationInfo(
            "GENESIS", "GENESIS", "GENESIS", "Genesis Block"
        );

        blocks[0] = Property(
            0, loc, "Government", "", "", "", block.timestamp, 0, msg.sender
        );
    }

    // -------- Register Property --------
    function registerProperty(
        uint256 pid,
        string memory district,
        string memory taluk,
        string memory village,
        string memory owner,
        string memory ipfsHash,
        string memory docProofHash,
        string memory encryptedTxHash
    )
        public
        returns(uint256)
    {
        require(authorizedRegistrars[msg.sender], "Not authorized");

        uint256 prev = 0;

        if (history[pid].length > 0) {
            prev = history[pid][history[pid].length - 1];
        }

        LocationInfo memory loc = LocationInfo(
            district,
            taluk,
            village,
            string(abi.encodePacked(district, ", ", taluk, ", ", village))
        );

        blocks[blockCount] = Property(
            pid,
            loc,
            owner,
            ipfsHash,
            docProofHash,
            encryptedTxHash,
            block.timestamp,
            prev,
            msg.sender
        );

        history[pid].push(blockCount);

        blockCount++;
        return blockCount - 1;
    }

    // -------- Get History --------
    function getHistory(uint256 pid) public view returns(uint256[] memory) {
        return history[pid];
    }

    // -------- Get Block --------
    function getBlock(uint256 id)
        public
        view
        returns (
            uint256,
            string memory,
            string memory,
            string memory,
            string memory,
            string memory,
            uint256,
            uint256,
            address
        )
    {
        Property memory b = blocks[id];

        return (
            b.pid,
            b.location.fullLocation,
            b.owner,
            b.ipfsHash,
            b.docProofHash,
            b.encryptedTxHash,
            b.timestamp,
            b.previousTx,
            b.registrar
        );
    }
}
