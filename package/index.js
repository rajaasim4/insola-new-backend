const crypto = require('crypto');
const https = require("https");

class Tranzila {

	#terminal;
	#publicKey;
	#privateKey;
	#TranzilaPW;

	constructor(terminal, publicKey, privateKey, TranzilaPW) {
		this.#publicKey = publicKey;
		this.#privateKey = privateKey;
		this.#terminal = terminal;
		this.#TranzilaPW = TranzilaPW;
	}

	async makeRequest(method, url, data) {
		return new Promise((resolve, reject) => {
			try {
				let headers = this.#generateHeaders();
				const dataToSend = data ? JSON.stringify(data) : undefined;
				if (dataToSend)
					headers['Content-Length'] = dataToSend.length;

				let request = https.request(url, {
					method,
					headers
				}, (res) => {
					let responseBuffs = [];
					let responseStr = '';

					res.on('data', (chunk) => {
						if (Buffer.isBuffer(chunk))
							responseBuffs.push(chunk);
						else
							responseStr = responseStr + chunk;
					}).on('end', () => {
						try {
							responseStr = responseBuffs.length > 0 ?
								Buffer.concat(responseBuffs).toString('utf8') : responseStr;
							const json = JSON.parse(responseStr);
							resolve(json);
						} catch (e) {
							console.error("Unable to parse response", responseStr, e);
							reject(e);
						}
					});
				})

				request.on('error', (err) => {
					reject(err);
				});
				if (dataToSend)
					request.write(dataToSend);
				request.end();
			} catch (e) {
				reject(e);
			}
		});
	}

	async handshakeRequest(data) {
		return new Promise((resolve, reject) => {
			try {
				let headers = this.#generateHeaders();

				const url = new URL('https://api.tranzila.com/v1/handshake/create');
				url.searchParams.set('supplier', this.#terminal);
				url.searchParams.set('TranzilaPW', this.#TranzilaPW);
				for (const key of Object.keys(data))
					url.searchParams.set(key, data[key]);

				let request = https.get({
					hostname: url.hostname,
					path: url.pathname + url.search,
					headers
				}, (res) => {
					let responseBuffs = [];
					let responseStr = '';

					res.on('data', (chunk) => {
						if (Buffer.isBuffer(chunk))
							responseBuffs.push(chunk);
						else
							responseStr = responseStr + chunk;
					}).on('end', () => {
						try {
							responseStr = responseBuffs.length > 0 ?
								Buffer.concat(responseBuffs).toString('utf8') : responseStr;
							const parts = responseStr.trim().split("=")
							if (parts.length !== 2) {
								console.error(`Unable to parse response: ${responseStr}`);
								reject(new Error(`Unable to parse response: ${responseStr}`));
								return;
							}
							if (parts[0].trim() !== "thtk") {
								console.error(`Unable to extract thtk from response: ${responseStr}`);
								reject(new Error(`Unable to extract thtk from response: ${responseStr}`));
								return;
							}
							resolve(parts[1].trim());
						} catch (e) {
							console.error("Unable to parse response", responseStr, e);
							reject(e);
						}
					});
				})

				request.on('error', (err) => {
					reject(err);
				});
			} catch (e) {
				reject(e);
			}
		});
	}

	#generateHeaders() {
		const time = Math.round((new Date()).getTime() / 1000);
		const nonce = crypto.randomBytes(40).toString('hex');
		const hash = crypto
			.createHmac('sha256', this.#privateKey + time + nonce)
			.update(this.#publicKey)
			.digest('hex');

		return {
			'Content-Type': 'application/json',
			'User-Agent': 'Server',
			'X-tranzila-api-app-key': this.#publicKey,
			'X-tranzila-api-request-time': time,
			'X-tranzila-api-nonce': nonce,
			'X-tranzila-api-access-token': hash
		}
	}

	static getTransactionResponseCodeMessage(code, language = 'en') {
		const db = require('./resources/transactionResponseCodeMessages.json');
		const map = db[code ?? ""] ?? {};
		return map[(language ?? 'en').toLowerCase()] ?? map['en'] ?? map['he'] ?? undefined;
	}
}

module.exports = Tranzila;