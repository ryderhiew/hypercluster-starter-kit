// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MyToken
 * @dev Example ERC20 token for HyperX blockchain
 * 
 * Features:
 * - Fixed initial supply minted to deployer
 * - Burnable
 * - Owner can mint additional tokens
 */
contract MyToken is ERC20, ERC20Burnable, Ownable {
    uint8 private immutable _decimals;

    /**
     * @param name_ Token name
     * @param symbol_ Token symbol
     * @param decimals_ Token decimals (e.g., 18 for standard, 6 for USDT-like)
     * @param initialSupply_ Initial supply (in whole tokens, not wei)
     * @param owner_ Address that will own the contract and receive initial supply
     */
    constructor(
        string memory name_,
        string memory symbol_,
        uint8 decimals_,
        uint256 initialSupply_,
        address owner_
    ) ERC20(name_, symbol_) Ownable(owner_) {
        require(owner_ != address(0), "Owner cannot be zero address");
        _decimals = decimals_;
        _mint(owner_, initialSupply_ * 10 ** decimals_);
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    /**
     * @dev Owner can mint additional tokens
     */
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
