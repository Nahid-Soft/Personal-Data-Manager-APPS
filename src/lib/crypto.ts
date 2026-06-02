import CryptoJS from 'crypto-js';

// This key should ideally come from user input (master password)
// but for this demo, we'll use a user-specific derivation or the master key from env
// Best practice: The encryption happens on the client side so the server never sees the raw data.
// The "master password" the user enters is used as the key.

export const encryptData = (data: string, secretKey: string) => {
  return CryptoJS.AES.encrypt(data, secretKey).toString();
};

export const decryptData = (ciphertext: string, secretKey: string) => {
  const bytes = CryptoJS.AES.decrypt(ciphertext, secretKey);
  try {
    return bytes.toString(CryptoJS.enc.Utf8);
  } catch (e) {
    return null;
  }
};
