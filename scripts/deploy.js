require("dotenv").config();
const fs = require("fs");
const path = require("path");
const solc = require("solc");
const { ethers } = require("ethers");

// ============================================
// CONFIGURATION - Edit these for your contract
// ============================================
const CONTRACT_FILE = "MyToken.sol";
const CONTRACT_NAME = "MyToken";

// Constructor arguments for MyToken
const CONSTRUCTOR_ARGS = {
  name: "My Token",
  symbol: "MTK",
  decimals: 18,
  initialSupply: 1000000, // 1 million tokens
  // owner will be set to deployer address
};

// ============================================
// DO NOT EDIT BELOW (unless you know what you're doing)
// ============================================

const RPC_URL = "https://rpc.hyperx.technology";
const CHAIN_ID = 88888;

function findImports(importPath) {
  try {
    let fullPath;
    if (importPath.startsWith("@")) {
      fullPath = path.join(process.cwd(), "node_modules", importPath);
    } else {
      fullPath = path.join(process.cwd(), "contracts", importPath);
    }
    return { contents: fs.readFileSync(fullPath, "utf8") };
  } catch (e) {
    return { error: "File not found: " + importPath };
  }
}

function compile() {
  console.log(`\n📦 Compiling ${CONTRACT_FILE}...`);
  
  const sourcePath = path.join("contracts", CONTRACT_FILE);
  const source = fs.readFileSync(sourcePath, "utf8");

  const input = {
    language: "Solidity",
    sources: {
      [CONTRACT_FILE]: { content: source },
    },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "paris", // IMPORTANT: HyperX uses paris EVM
      metadata: { bytecodeHash: "none" }, // Easier verification
      outputSelection: {
        "*": {
          "*": ["abi", "evm.bytecode.object"],
        },
      },
    },
  };

  const output = JSON.parse(
    solc.compile(JSON.stringify(input), { import: findImports })
  );

  // Check for errors
  if (output.errors) {
    const errors = output.errors.filter((e) => e.severity === "error");
    if (errors.length > 0) {
      errors.forEach((e) => console.error(e.formattedMessage));
      throw new Error("Compilation failed");
    }
    // Show warnings
    output.errors
      .filter((e) => e.severity === "warning")
      .forEach((e) => console.warn(e.formattedMessage));
  }

  const contract = output.contracts[CONTRACT_FILE][CONTRACT_NAME];
  if (!contract) {
    throw new Error(`Contract ${CONTRACT_NAME} not found in ${CONTRACT_FILE}`);
  }

  console.log("✅ Compilation successful");

  return {
    abi: contract.abi,
    bytecode: "0x" + contract.evm.bytecode.object,
  };
}

function generateVerifyJson(source, contractFile) {
  // Collect all sources for verification
  const sources = {};
  const processed = new Set();

  function collectSources(content, filePath) {
    if (processed.has(filePath)) return;
    processed.add(filePath);

    sources[filePath] = { content };

    // Find imports
    const importRegex = /import\s+.*?["']([^"']+)["'];/g;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      const importPath = match[1];
      let fullPath, key;

      if (importPath.startsWith("@")) {
        fullPath = path.join(process.cwd(), "node_modules", importPath);
        key = importPath;
      } else if (importPath.startsWith(".")) {
        fullPath = path.join(path.dirname(filePath), importPath);
        key = path.normalize(fullPath).replace(process.cwd() + path.sep, "");
      } else {
        fullPath = path.join(process.cwd(), "contracts", importPath);
        key = importPath;
      }

      try {
        const importContent = fs.readFileSync(fullPath, "utf8");
        collectSources(importContent, key);
      } catch (e) {
        console.warn(`Warning: Could not read ${importPath}`);
      }
    }
  }

  collectSources(source, contractFile);

  const verifyJson = {
    language: "Solidity",
    sources,
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "paris",
      metadata: { bytecodeHash: "none" },
      outputSelection: {
        "*": {
          "*": ["abi", "evm.bytecode.object"],
        },
      },
    },
  };

  return verifyJson;
}

async function main() {
  // Validate environment
  if (!process.env.PRIVATE_KEY) {
    console.error("❌ Error: PRIVATE_KEY not set in .env file");
    console.error("   Copy .env.example to .env and add your private key");
    process.exit(1);
  }

  // Compile
  const { abi, bytecode } = compile();

  // Connect to network
  console.log(`\n🔗 Connecting to HyperX (Chain ID: ${CHAIN_ID})...`);
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  const deployerAddress = await wallet.getAddress();

  console.log(`   Deployer: ${deployerAddress}`);

  // Check balance
  const balance = await provider.getBalance(deployerAddress);
  console.log(`   Balance: ${ethers.formatEther(balance)} HPX`);

  if (balance === 0n) {
    console.error("❌ Error: Deployer has no HPX for gas");
    process.exit(1);
  }

  // Prepare constructor arguments
  const constructorArgs = [
    CONSTRUCTOR_ARGS.name,
    CONSTRUCTOR_ARGS.symbol,
    CONSTRUCTOR_ARGS.decimals,
    CONSTRUCTOR_ARGS.initialSupply,
    deployerAddress, // owner = deployer
  ];

  console.log(`\n📋 Contract: ${CONTRACT_NAME}`);
  console.log(`   Name: ${CONSTRUCTOR_ARGS.name}`);
  console.log(`   Symbol: ${CONSTRUCTOR_ARGS.symbol}`);
  console.log(`   Decimals: ${CONSTRUCTOR_ARGS.decimals}`);
  console.log(`   Initial Supply: ${CONSTRUCTOR_ARGS.initialSupply.toLocaleString()}`);

  // Deploy
  console.log("\n🚀 Deploying...");
  const factory = new ethers.ContractFactory(abi, bytecode, wallet);

  // Estimate gas
  const deployTx = await factory.getDeployTransaction(...constructorArgs);
  const gasEstimate = await provider.estimateGas(deployTx);
  console.log(`   Estimated gas: ${gasEstimate.toString()}`);

  const contract = await factory.deploy(...constructorArgs);
  console.log(`   Transaction sent: ${contract.deploymentTransaction().hash}`);

  // Wait for confirmation
  console.log("   Waiting for confirmation...");
  const receipt = await contract.deploymentTransaction().wait();
  const contractAddress = await contract.getAddress();

  console.log("\n✅ Contract deployed!");
  console.log(`   Address: ${contractAddress}`);
  console.log(`   Tx Hash: ${receipt.hash}`);
  console.log(`   Gas Used: ${receipt.gasUsed.toString()}`);

  // Save deployment info
  const deploymentInfo = {
    contractName: CONTRACT_NAME,
    address: contractAddress,
    deployer: deployerAddress,
    constructorArgs,
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    chainId: CHAIN_ID,
    timestamp: new Date().toISOString(),
  };

  // Create deployments directory
  if (!fs.existsSync("deployments")) {
    fs.mkdirSync("deployments");
  }

  // Save deployment info
  fs.writeFileSync(
    `deployments/${CONTRACT_NAME}-${contractAddress.slice(0, 8)}.json`,
    JSON.stringify(deploymentInfo, null, 2)
  );

  // Save ABI
  fs.writeFileSync(
    `deployments/${CONTRACT_NAME}.abi.json`,
    JSON.stringify(abi, null, 2)
  );

  // Generate verify.json
  const source = fs.readFileSync(path.join("contracts", CONTRACT_FILE), "utf8");
  const verifyJson = generateVerifyJson(source, CONTRACT_FILE);
  fs.writeFileSync("verify.json", JSON.stringify(verifyJson, null, 2));

  // Encode constructor args for verification
  const abiCoder = new ethers.AbiCoder();
  const encodedArgs = abiCoder.encode(
    ["string", "string", "uint8", "uint256", "address"],
    constructorArgs
  );

  console.log("\n📄 Files saved:");
  console.log(`   - deployments/${CONTRACT_NAME}-${contractAddress.slice(0, 8)}.json`);
  console.log(`   - deployments/${CONTRACT_NAME}.abi.json`);
  console.log(`   - verify.json`);

  console.log("\n🔍 To verify your contract:");
  console.log(`   1. Edit scripts/verify-api.js and update CONSTRUCTOR_ARGS.values:`);
  console.log(`      values: [`);
  console.log(`        "${CONSTRUCTOR_ARGS.name}",`);
  console.log(`        "${CONSTRUCTOR_ARGS.symbol}",`);
  console.log(`        ${CONSTRUCTOR_ARGS.decimals},`);
  console.log(`        ${CONSTRUCTOR_ARGS.initialSupply},`);
  console.log(`        "${deployerAddress}"`);
  console.log(`      ]`);
  console.log(`   2. Run: npm run verify ${contractAddress}`);

  console.log("\n🌐 View on explorer:");
  console.log(`   https://scan.hyperx.technology/address/${contractAddress}`);
}

main().catch((error) => {
  console.error("\n❌ Deployment failed:", error.message);
  process.exit(1);
});
