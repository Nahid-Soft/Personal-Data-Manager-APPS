/**
 * Web App Backend for Secure Personal Data Vault
 * Account: prince6652@gmail.com
 * Mode: Only Myself (Private Storage)
 * File Name: secure_vault_data.txt
 */

function doGet(e) {
  // 1. API Read Action Proxy
  if (e && e.parameter && e.parameter.action === 'read') {
    var rawText = readDataText();
    return ContentService.createTextOutput(rawText)
      .setMimeType(ContentService.MimeType.JSON);
  }
  
  // 2. Standalone Web View
  var html = HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Only Myself (ব্যক্তিগত তথ্য)')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setSandboxMode(HtmlService.SandboxMode.IFRAME)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  
  return html;
}

function doPost(e) {
  try {
    var rawData = e.postData.contents;
    var parsed = JSON.parse(rawData);
    
    // API Write Action Proxy
    if (parsed && parsed.action === 'write') {
      var writeResult = writeDataText(parsed.data);
      return ContentService.createTextOutput(JSON.stringify(writeResult))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    // Direct AJAX Action
    if (parsed && parsed.action === 'saveFromApp') {
      var writeResult = writeDataText(parsed.data);
      return ContentService.createTextOutput(JSON.stringify(writeResult))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'অবৈধ রিকোয়েস্ট অ্যাকশন!' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Underlying helper function to read raw file data as String.
 * Safe to call from both doGet/doPost and google.script.run.
 */
function readDataText() {
  var fileName = "secure_vault_data.txt";
  var files = DriveApp.getFilesByName(fileName);
  var content = "[]";
  
  if (files.hasNext()) {
    var file = files.next();
    content = file.getAs("text/plain").getDataAsString();
  } else {
    // Creating file initially if not exists cleanly
    DriveApp.createFile(fileName, "[]");
    content = "[]";
  }
  return content;
}

/**
 * Underprivileged helper function to write raw data string to DriveApp file.
 * Safe to call from both doGet/doPost and google.script.run.
 */
function writeDataText(dataStr) {
  var fileName = "secure_vault_data.txt";
  var files = DriveApp.getFilesByName(fileName);
  var file;
  
  if (files.hasNext()) {
    file = files.next();
    file.setContent(dataStr);
  } else {
    // Avoid MimeType string parameters to prevent syntax/type mismatches in different GAS versions
    file = DriveApp.createFile(fileName, dataStr);
  }
  
  return { 
    success: true, 
    updated: new Date().toISOString() 
  };
}

// -------------------------------------------------------------
// Direct entry points called by google.script.run from Index.html.
// They MUST return primitive serializable types, NOT a ContentService/TextOutput object!
// -------------------------------------------------------------

function readDataFile() {
  try {
    return readDataText();
  } catch (err) {
    throw new Error("গুগল ড্রাইভ থেকে ফাইল পড়তে লাইব্রেরি বা স্কোপিং সমস্যা হয়েছে: " + err.toString());
  }
}

function writeDataFile(dataStr) {
  try {
    var resultObj = writeDataText(dataStr);
    return JSON.stringify(resultObj);
  } catch (err) {
    throw new Error("গুগল ড্রাইভে ফাইল সেভ করতে লাইব্রেরি বা স্কোপিং সমস্যা হয়েছে: " + err.toString());
  }
}
