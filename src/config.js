/**
 * @file Config
 * @author svon.me@gmail.com
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const core = require('@actions/core');
const embeddedSecrets = require('./secrets');

let embeddedConfig;

const readSecretsFile = function (file) {
  if (!fs.existsSync(file)) {
    throw new Error(`Encrypted secrets file was not found: ${file}`);
  }

  try {
    // The generator writes a data-only CommonJS module.
    delete require.cache[require.resolve(file)];
    return require(file);
  } catch (error) {
    throw new Error(`Unable to load encrypted secrets file: ${error.message}`);
  }
};

const readConfiguredSecrets = function () {
  const decrypt = core.getInput('decrypt');
  if (decrypt) {
    const file = path.isAbsolute(decrypt)
      ? path.normalize(decrypt)
      : path.resolve(process.cwd(), decrypt);
    return readSecretsFile(file);
  }
  return embeddedSecrets;
};

const decodeBase64 = function (value, field) {
  if (typeof value !== 'string' || !value) {
    throw new Error(`Embedded secrets field '${field}' is empty.`);
  }
  const decoded = Buffer.from(value, 'base64');
  if (!decoded.length) {
    throw new Error(`Embedded secrets field '${field}' is invalid.`);
  }
  return decoded;
};

const decryptEmbeddedConfig = function () {
  if (embeddedConfig) {
    return embeddedConfig;
  }

  const secret = core.getInput('secret');
  if (!secret) {
    throw new Error('The required input secret was not provided.');
  }
  core.setSecret(secret);

  const secrets = readConfiguredSecrets();
  if (!secrets || secrets.version !== 1 || secrets.algorithm !== 'aes-256-gcm' || secrets.kdf !== 'scrypt') {
    throw new Error('Unsupported embedded secrets format.');
  }

  try {
    const salt = decodeBase64(secrets.salt, 'salt');
    const iv = decodeBase64(secrets.iv, 'iv');
    const authTag = decodeBase64(secrets.authTag, 'authTag');
    const ciphertext = decodeBase64(secrets.ciphertext, 'ciphertext');
    const scrypt = secrets.scrypt || {};
    const key = crypto.scryptSync(secret, salt, 32, {
      N: scrypt.N || 16384,
      r: scrypt.r || 8,
      p: scrypt.p || 1,
      maxmem: 64 * 1024 * 1024,
    });
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    const value = JSON.parse(plaintext);
    const required = ['region', 'bucket', 'host', 'access', 'secret'];
    for (const field of required) {
      if (typeof value[field] !== 'string' || !value[field]) {
        throw new Error(`Decrypted configuration field '${field}' is missing.`);
      }
    }

    core.setSecret(value.access);
    core.setSecret(value.secret);
    embeddedConfig = value;
    return embeddedConfig;
  } catch (error) {
    throw new Error(`Unable to decrypt embedded configuration: ${error.message}`);
  }
};

const config = function () {
  const embedded = decryptEmbeddedConfig();
  return {
    region: embedded.region,
    bucket: embedded.bucket,
    host: embedded.host,
    access: embedded.access,
    secret: embedded.secret,
    local: core.getInput('local'),
    remote: core.getInput('remote')
  };
}

module.exports = {config};
