/**
 * HyperX Contract Verification Script
 * 
 * Usage: node scripts/verify-api.js <contract-address>
 * Example: node scripts/verify-api.js 0x1234...
 */

const fs = require("fs");
const path = require("path");
const solc = require("solc");

// ============================================
// CONFIGURATION - Update these for your contract
// ============================================
const CONTRACT_ADDRESS = process.argv[2]; // From command line
const CONTRACT_FILE = "MyToken.sol";
const CONTRACT_NAME = "MyToken";

// Constructor arguments (update for your contract)
// For MyToken: name, symbol, decimals, initialSupply, owner
const CONSTRUCTOR_ARGS = {
  types: ["string", "string", "uint8", "uint256", "address"],
  values: [
    "My Token",                                      // name
    "MTK",                                           // symbol
    18,                                              // decimals
    1000000,                                         // initialSupply
    "0xYOUR_DEPLOYER_ADDRESS_HERE"                   // owner (deployer)
  ]
};

// ============================================
// SCRIPT - No need to edit below
// ============================================

const BLOCKSCOUT_API = "https://scan.hyperx.technology/api";

async function main() {
  // Validate
  if (!CONTRACT_ADDRESS || !CONTRACT_ADDRESS.startsWith("0x")) {
    console.log("\n🔍 HyperX Contract Verification");
    console.log("================================\n");
    console.log("Usage: node scripts/verify-api.js <contract-address>\n");
    console.log("Before running, update the CONSTRUCTOR_ARGS in this script");
    console.log("to match your deployment.\n");
    process.exit(1);
  }

  console.log("\n🔍 HyperX Contract Verification");
  console.log("================================\n");
  console.log(`Contract: ${CONTRACT_ADDRESS}`);
  console.log(`Name:     ${CONTRACT_NAME}`);

  // Get compiler version
  const solcVersion = getCompilerVersion();
  console.log(`Compiler: ${solcVersion}`);

  // Generate verify.json if not exists
  if (!fs.existsSync("verify.json")) {
    console.log("\n📦 Generating verify.json...");
    generateVerifyJson();
  }

  // Load verify.json
  const verifyJson = JSON.parse(fs.readFileSync("verify.json", "utf8"));
  console.log(`Sources:  ${Object.keys(verifyJson.sources).length} files`);

  // Encode constructor arguments
  const constructorArgs = encodeConstructorArgs();
  console.log(`Args:     ${constructorArgs.slice(0, 40)}...`);

  // Submit verification
  console.log("\n📤 Submitting to BlockScout...");

  const params = new URLSearchParams();
  params.append("module", "contract");
  params.append("action", "verifysourcecode");
  params.append("contractaddress", CONTRACT_ADDRESS);
  params.append("sourceCode", JSON.stringify(verifyJson));
  params.append("codeformat", "solidity-standard-json-input");
  params.append("contractname", `${CONTRACT_FILE}:${CONTRACT_NAME}`);
  params.append("compilerversion", solcVersion);
  params.append("constructorArguements", constructorArgs); // BlockScout typo is intentional

  const response = await fetch(BLOCKSCOUT_API, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  const result = await response.json();

  if (result.status === "1" && result.message === "OK") {
    console.log("\n✅ Verification submitted successfully!");
    console.log(`\n🌐 View your verified contract:`);
    console.log(`   https://scan.hyperx.technology/address/${CONTRACT_ADDRESS}?tab=contract`);
  } else {
    console.log("\n❌ Verification failed:");
    console.log(`   ${JSON.stringify(result, null, 2)}`);
  }
}

function getCompilerVersion() {
  // Get version from installed solc
  const version = solc.version();
  // Format: "0.8.28+commit.7893614a.Emscripten.clang" -> "v0.8.28+commit.7893614a"
  const match = version.match(/^(\d+\.\d+\.\d+)\+commit\.([a-f0-9]+)/);
  if (match) {
    return `v${match[1]}+commit.${match[2]}`;
  }
  return version;
}

function encodeConstructorArgs() {
  const { ethers } = require("ethers");
  const abiCoder = new ethers.AbiCoder();
  const encoded = abiCoder.encode(CONSTRUCTOR_ARGS.types, CONSTRUCTOR_ARGS.values);
  return encoded.slice(2); // Remove 0x prefix
}

function generateVerifyJson() {
  const sources = {};
  const processed = new Set();

  function collectSources(filePath, key) {
    if (processed.has(key)) return;
    processed.add(key);

    const content = fs.readFileSync(filePath, "utf8");
    sources[key] = { content };

    // Find and process imports
    const importRegex = /import\s+.*?["']([^"']+)["'];/g;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      const importPath = match[1];
      let fullPath, importKey;

      if (importPath.startsWith("@")) {
        fullPath = path.join(process.cwd(), "node_modules", importPath);
        importKey = importPath;
      } else {
        fullPath = path.join(path.dirname(filePath), importPath);
        importKey = importPath;
      }

      if (fs.existsSync(fullPath)) {
        collectSources(fullPath, importKey);
      }
    }
  }

  const mainPath = path.join(process.cwd(), "contracts", CONTRACT_FILE);
  collectSources(mainPath, CONTRACT_FILE);

  const verifyJson = {
    language: "Solidity",
    sources,
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "paris",
      metadata: { bytecodeHash: "none" },
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
    },
  };

  fs.writeFileSync("verify.json", JSON.stringify(verifyJson, null, 2));
  console.log("   Created verify.json");
}

main().catch((err) => {
  console.error("\n❌ Error:", err.message);
  process.exit(1);
});
