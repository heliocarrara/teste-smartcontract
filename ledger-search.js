/**
 * @fileoverview Soroban NFT Contract Interaction Script
 * This script provides comprehensive functionality to interact with NFT contracts on Soroban
 * including metadata retrieval, wallet balance checking, and ownership verification.
 */

const { Contract, SorobanRpc, Address, nativeToScVal } = require('@stellar/soroban-client');

// Configuration constants
const CONFIG = {
  CONTRACT_ID: process.env.CONTRACT_ID || 'YOUR_CONTRACT_ID',
  RPC_URL: process.env.RPC_URL || 'https://your-soroban-rpc-endpoint',
  DEFAULT_WALLET: process.env.DEFAULT_WALLET || 'G...',
  LOG_LEVEL: process.env.LOG_LEVEL || 'INFO'
};

// Logging utility
const Logger = {
  info: (message, data = null) => {
    if (CONFIG.LOG_LEVEL === 'DEBUG' || CONFIG.LOG_LEVEL === 'INFO') {
      console.log(`[INFO] ${message}`, data ? JSON.stringify(data, null, 2) : '');
    }
  },
  error: (message, error = null) => {
    console.error(`[ERROR] ${message}`, error ? error.message : '');
  },
  debug: (message, data = null) => {
    if (CONFIG.LOG_LEVEL === 'DEBUG') {
      console.log(`[DEBUG] ${message}`, data ? JSON.stringify(data, null, 2) : '');
    }
  }
};

/**
 * Validates wallet address format
 * @param {string} walletAddress - The wallet address to validate
 * @returns {boolean} - True if valid, false otherwise
 */
function validateWalletAddress(walletAddress) {
  if (!walletAddress || typeof walletAddress !== 'string') {
    return false;
  }
  // Basic Stellar address validation (starts with G and is 56 characters)
  return /^G[A-Z0-9]{55}$/.test(walletAddress);
}

/**
 * Validates token ID format
 * @param {number|string} tokenId - The token ID to validate
 * @returns {boolean} - True if valid, false otherwise
 */
function validateTokenId(tokenId) {
  return tokenId !== null && tokenId !== undefined && 
         (typeof tokenId === 'number' || typeof tokenId === 'string') &&
         !isNaN(Number(tokenId));
}

/**
 * Retrieves NFT metadata from the contract
 * @param {Contract} contract - The contract instance
 * @returns {Promise<Object>} - NFT metadata object
 */
async function getNftMetadata(contract) {
  try {
    Logger.debug('Fetching NFT metadata...');
    
    // Try different metadata methods based on contract implementation
    let metadata;
    try {
      metadata = await contract.call('get_metadata', []);
    } catch (error) {
      // Fallback to individual calls if get_metadata doesn't exist
      Logger.debug('get_metadata not available, trying individual calls...');
      const name = await contract.call('name', []);
      const symbol = await contract.call('symbol', []);
      metadata = { name, symbol };
    }
    
    Logger.info('NFT Metadata retrieved successfully', metadata);
    return metadata;
  } catch (error) {
    Logger.error('Failed to retrieve NFT metadata', error);
    throw new Error(`Metadata retrieval failed: ${error.message}`);
  }
}

/**
 * Gets the balance of NFTs for a specific wallet
 * @param {Contract} contract - The contract instance
 * @param {string} walletAddress - The wallet address to check
 * @returns {Promise<number>} - Number of NFTs in the wallet
 */
async function getWalletBalance(contract, walletAddress) {
  try {
    if (!validateWalletAddress(walletAddress)) {
      throw new Error('Invalid wallet address format');
    }
    
    Logger.debug(`Fetching balance for wallet: ${walletAddress}`);
    const address = Address.fromString(walletAddress);
    const balance = await contract.call('balance_of', [address.toScVal()]);
    
    Logger.info(`Wallet balance: ${balance} NFTs`);
    return balance;
  } catch (error) {
    Logger.error('Failed to retrieve wallet balance', error);
    throw new Error(`Balance retrieval failed: ${error.message}`);
  }
}

/**
 * Lists all token IDs owned by a specific wallet
 * @param {Contract} contract - The contract instance
 * @param {string} walletAddress - The wallet address to check
 * @returns {Promise<Array>} - Array of token IDs
 */
async function getWalletTokenIds(contract, walletAddress) {
  try {
    if (!validateWalletAddress(walletAddress)) {
      throw new Error('Invalid wallet address format');
    }
    
    Logger.debug(`Fetching token IDs for wallet: ${walletAddress}`);
    const address = Address.fromString(walletAddress);
    const balance = await getWalletBalance(contract, walletAddress);
    
    const tokenIds = [];
    for (let i = 0; i < balance; i++) {
      try {
        const tokenId = await contract.call('token_of_owner_by_index', [
          address.toScVal(), 
          nativeToScVal(i)
        ]);
        tokenIds.push(tokenId);
        Logger.debug(`Token ID #${i}: ${tokenId}`);
      } catch (error) {
        Logger.error(`Failed to get token at index ${i}`, error);
        // Continue with other tokens even if one fails
      }
    }
    
    Logger.info(`Found ${tokenIds.length} token IDs in wallet`);
    return tokenIds;
  } catch (error) {
    Logger.error('Failed to retrieve wallet token IDs', error);
    throw new Error(`Token ID retrieval failed: ${error.message}`);
  }
}

/**
 * Gets the total supply of NFTs from the contract
 * @param {Contract} contract - The contract instance
 * @returns {Promise<number>} - Total number of NFTs in existence
 */
async function getTotalSupply(contract) {
  try {
    Logger.debug('Fetching total supply...');
    const totalSupply = await contract.call('total_supply', []);
    
    Logger.info(`Total NFTs in existence: ${totalSupply}`);
    return totalSupply;
  } catch (error) {
    Logger.error('Failed to retrieve total supply', error);
    throw new Error(`Total supply retrieval failed: ${error.message}`);
  }
}

/**
 * Gets the owner of a specific NFT
 * @param {Contract} contract - The contract instance
 * @param {number|string} tokenId - The token ID to check
 * @returns {Promise<string>} - Owner address of the NFT
 */
async function getTokenOwner(contract, tokenId) {
  try {
    if (!validateTokenId(tokenId)) {
      throw new Error('Invalid token ID format');
    }
    
    Logger.debug(`Fetching owner for token ID: ${tokenId}`);
    const owner = await contract.call('owner_of', [nativeToScVal(tokenId)]);
    
    Logger.info(`Owner of token ${tokenId}: ${owner}`);
    return owner;
  } catch (error) {
    Logger.error(`Failed to retrieve owner for token ${tokenId}`, error);
    throw new Error(`Owner retrieval failed: ${error.message}`);
  }
}

/**
 * Gets transaction details from Soroban
 * @param {SorobanRpc.Server} server - The RPC server instance
 * @param {string} transactionHash - The transaction hash to look up
 * @returns {Promise<Object>} - Transaction details
 */
async function getTransactionDetails(server, transactionHash) {
  try {
    Logger.debug(`Fetching transaction details for: ${transactionHash}`);
    const transaction = await server.getTransaction(transactionHash);
    
    Logger.info('Transaction details retrieved successfully');
    return transaction;
  } catch (error) {
    Logger.error('Failed to retrieve transaction details', error);
    throw new Error(`Transaction lookup failed: ${error.message}`);
  }
}

/**
 * Analyzes transaction to extract contract and account information
 * @param {Object} transaction - The transaction object
 * @returns {Object} - Extracted information
 */
function analyzeTransaction(transaction) {
  try {
    const analysis = {
      status: transaction.status,
      contractId: null,
      accounts: [],
      operations: []
    };
    
    // Extract contract ID from transaction operations
    if (transaction.result && transaction.result.operations) {
      transaction.result.operations.forEach(op => {
        if (op.contractId) {
          analysis.contractId = op.contractId;
        }
        if (op.accounts) {
          analysis.accounts.push(...op.accounts);
        }
        analysis.operations.push({
          type: op.type,
          contractId: op.contractId,
          function: op.function
        });
      });
    }
    
    // Extract from envelope if available
    if (transaction.envelope && transaction.envelope.operations) {
      transaction.envelope.operations.forEach(op => {
        if (op.contractId) {
          analysis.contractId = analysis.contractId || op.contractId;
        }
      });
    }
    
    Logger.info('Transaction analysis completed', analysis);
    return analysis;
  } catch (error) {
    Logger.error('Failed to analyze transaction', error);
    throw new Error(`Transaction analysis failed: ${error.message}`);
  }
}

/**
 * Main function to demonstrate NFT contract interactions
 * @param {string} transactionHash - Optional transaction hash to analyze
 * @returns {Promise<void>}
 */
async function main(transactionHash = null) {
  try {
    Logger.info('Starting NFT contract interaction...');
    
    // Initialize RPC server connection
    const rpcUrl = CONFIG.RPC_URL || 'https://soroban-testnet.stellar.org';
    const server = new SorobanRpc.Server(rpcUrl);
    
    Logger.info('RPC server connection established', { rpcUrl });
    
    // If transaction hash is provided, analyze it first
    if (transactionHash) {
      console.log('\n=== TRANSACTION ANALYSIS ===');
      console.log(`Analyzing transaction: ${transactionHash}`);
      
      try {
        const transaction = await getTransactionDetails(server, transactionHash);
        console.log('Transaction Status:', transaction.status);
        
        if (transaction.status === 'SUCCESS') {
          const analysis = analyzeTransaction(transaction);
          
          if (analysis.contractId) {
            console.log('Contract ID found:', analysis.contractId);
            CONFIG.CONTRACT_ID = analysis.contractId;
          }
          
          if (analysis.accounts.length > 0) {
            console.log('Accounts involved:', analysis.accounts);
            if (analysis.accounts[0]) {
              CONFIG.DEFAULT_WALLET = analysis.accounts[0];
            }
          }
          
          console.log('Operations:', analysis.operations);
        } else {
          console.log('Transaction was not successful or not found');
        }
      } catch (error) {
        Logger.error('Failed to analyze transaction, continuing with default config', error);
      }
    }
    
    // Validate configuration
    if (CONFIG.CONTRACT_ID === 'YOUR_CONTRACT_ID') {
      Logger.info('No contract ID available, skipping contract operations');
      return;
    }
    
    // Initialize contract connection
    const contract = new Contract(CONFIG.CONTRACT_ID);
    
    Logger.info('Contract connection established', {
      contractId: CONFIG.CONTRACT_ID
    });
    
    // 1. Get NFT metadata
    try {
      const metadata = await getNftMetadata(contract);
      console.log('\n=== NFT METADATA ===');
      console.log('Name:', metadata.name);
      console.log('Symbol:', metadata.symbol);
    } catch (error) {
      Logger.error('Failed to get NFT metadata', error);
    }
    
    // 2. Get wallet information
    if (validateWalletAddress(CONFIG.DEFAULT_WALLET)) {
      console.log('\n=== WALLET INFORMATION ===');
      try {
        const balance = await getWalletBalance(contract, CONFIG.DEFAULT_WALLET);
        console.log(`Wallet: ${CONFIG.DEFAULT_WALLET}`);
        console.log(`Balance: ${balance} NFTs`);
        
        // List token IDs
        const tokenIds = await getWalletTokenIds(contract, CONFIG.DEFAULT_WALLET);
        console.log('Token IDs:', tokenIds);
      } catch (error) {
        Logger.error('Failed to get wallet information', error);
      }
    } else {
      Logger.info('Skipping wallet operations - invalid default wallet address');
    }
    
    // 3. Get total supply
    console.log('\n=== TOTAL SUPPLY ===');
    try {
      const totalSupply = await getTotalSupply(contract);
      console.log(`Total NFTs in existence: ${totalSupply}`);
      
      // 4. Get owner of first token (if any exist)
      if (totalSupply > 0) {
        console.log('\n=== TOKEN OWNERSHIP ===');
        try {
          const firstTokenId = await contract.call('token_by_index', [nativeToScVal(0)]);
          const owner = await getTokenOwner(contract, firstTokenId);
          console.log(`Owner of token ${firstTokenId}: ${owner}`);
        } catch (error) {
          Logger.error('Failed to get first token owner', error);
        }
      }
    } catch (error) {
      Logger.error('Failed to get total supply', error);
    }
    
    Logger.info('NFT contract interaction completed successfully');
    
  } catch (error) {
    Logger.error('Main execution failed', error);
    process.exit(1);
  }
}

// Execute main function if this script is run directly
if (require.main === module) {
  // Get transaction hash from command line arguments
  const transactionHash = process.argv[2] || null;
  
  if (transactionHash) {
    Logger.info(`Running with transaction hash: ${transactionHash}`);
  } else {
    Logger.info('Running with default configuration');
  }
  
  main(transactionHash).catch((error) => {
    Logger.error('Unhandled error in main execution', error);
    process.exit(1);
  });
}

module.exports = {
  getNftMetadata,
  getWalletBalance,
  getWalletTokenIds,
  getTotalSupply,
  getTokenOwner,
  getTransactionDetails,
  analyzeTransaction,
  validateWalletAddress,
  validateTokenId,
  Logger,
  main
};
