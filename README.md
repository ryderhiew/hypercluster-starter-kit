# HyperX Smart Contract Starter Kit

Deploy and verify smart contracts on HyperX blockchain with ease.

## 🌐 Network Details

| Parameter | Value |
|-----------|-------|
| Network Name | HyperCluster |
| RPC URL | `https://rpc.hypercluster.org` |
| Chain ID | `825878` |
| Currency Symbol | `HYPEC` |
| Block Explorer | `https://explorer.hypercluster.org` |
| EVM Version | `Paris` |

### Add to MetaMask

Use these values to add HyperX network to MetaMask or any Web3 wallet.

## 🚀 Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/ryderhiew/hypercluster-starter-kit.git
cd hypercluster-starter-kit
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your private key:

```env
PRIVATE_KEY=your_private_key_without_0x
```

### 3. Deploy

```bash
npm run deploy
```

### 4. Verify

```bash
npm run verify 0xYourContractAddress
```

## 📁 Project Structure

```
hyperx-starter-kit/
├── contracts/
│   └── MyToken.sol          # Example ERC20 token
├── scripts/
│   ├── deploy.js            # Deployment script
│   └── verify-api.js        # API verification (recommended)
├── .env.example
├── package.json
└── README.md
```

## ⚠️ Important: HyperX Compatibility

HyperX uses **EVM version `paris`** (pre-Shanghai). This means:

- ✅ Solidity 0.8.x works fine
- ✅ OpenZeppelin contracts work fine  
- ❌ `PUSH0` opcode is NOT supported

The starter kit handles this automatically by setting `evmVersion: "paris"` in compiler settings.

## 📝 Creating Your Own Contract

1. Add your `.sol` file to `contracts/`
2. Update `scripts/deploy.js`:
   - Change `CONTRACT_FILE` and `CONTRACT_NAME`
   - Update `CONSTRUCTOR_ARGS` to match your constructor
3. Update `scripts/verify-api.js`:
   - Change `CONTRACT_FILE` and `CONTRACT_NAME`  
   - Update `CONSTRUCTOR_ARGS` to match your deployment
4. Run `npm run deploy`
5. Run `npm run verify 0xYourAddress`

## 🔍 Contract Verification

### Recommended: API Verification

The `verify-api.js` script verifies directly via BlockScout API - faster and more reliable than the web UI.

```bash
npm run verify 0xYourContractAddress
```

**Before running**, edit `scripts/verify-api.js` and update:

```javascript
// Your constructor argument types and values
const CONSTRUCTOR_ARGS = {
  types: ["string", "string", "uint8", "uint256", "address"],
  values: [
    "My Token",           // name
    "MTK",                // symbol
    18,                   // decimals
    1000000,              // initialSupply
    "0xYourAddress"       // owner
  ]
};
```

### Alternative: BlockScout UI

If you prefer the web interface:

1. Go to https://explorer.hypercluster.org/contract-verification
2. Select **"Solidity (Standard JSON input)"**
3. Upload the `verify.json` generated after deployment
4. Contract name: Your contract name (e.g., `MyToken`)
5. Compiler version: Must match `solc` version in `package.json`
6. Check "Try to fetch constructor arguments automatically"

## 🔧 Compiler Version

The compiler version for verification must exactly match what's in `package.json`:

```json
"solc": "^0.8.28"
```

The verification script auto-detects this. If verifying manually, find your exact version:

```bash
node -e "console.log(require('solc').version())"
```

## 🛠 Troubleshooting

### "invalid opcode: PUSH0"
Your compiler is targeting Shanghai EVM. This starter kit already sets `evmVersion: "paris"` - if you see this error with your own setup, add it to your compiler settings.

### "Failed to verify" on BlockScout UI
Use the API verification instead: `npm run verify 0xYourAddress`

### RPC Connection Issues
Check if https://rpc.hypercluster.org is accessible.

### Constructor Arguments Mismatch
Make sure `CONSTRUCTOR_ARGS` in `verify-api.js` exactly matches what you passed during deployment. Order and types matter!

## 📚 Resources

- [HyperCluster Explorer](https://explorer.hypercluster.org)
- [OpenZeppelin Contracts](https://docs.openzeppelin.com/contracts)
- [Solidity Docs](https://docs.soliditylang.org)

## 📄 License

MIT
