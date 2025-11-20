/************************************************************
 FIXED APP.JS — MetaMask Compatible (2025)
*************************************************************/

let contract;
let accounts;

/************************************************************
 1. Load Web3 (MetaMask Compatible)
*************************************************************/
async function loadWeb3() {

    if (window.ethereum) {
        console.log("MetaMask detected");

        // Create Web3 instance the NEW way
        window.web3 = new Web3(window.ethereum);

        // Request accounts permission
        await window.ethereum.request({ method: "eth_requestAccounts" });

    } else {
        alert("❌ MetaMask not detected! Install MetaMask to continue.");
    }
}

/************************************************************
 2. Load Contract ABI + Address (automatic)
*************************************************************/
async function loadContract() {
    try {
        const res = await fetch("../build/contracts/LandRegistryV2.json");
        const contractJSON = await res.json();

        // Detect actual network ID from MetaMask
        const networkId = await window.ethereum.request({
            method: "net_version"
        });

        console.log("🔍 MetaMask Network ID:", networkId);
        console.log("🔍 Contract Networks:", contractJSON.networks);

        // Check if contract is deployed on this network
        if (!contractJSON.networks[networkId]) {
            alert(`
❌ Contract is NOT deployed on current network!

MetaMask Network ID = ${networkId}
Contract deployed on = ${Object.keys(contractJSON.networks)}

➡ FIX: Run "truffle migrate --reset"
➡ Ensure MetaMask uses the SAME Ganache RPC
            `);
            return;
        }

        const address = contractJSON.networks[networkId].address;

        contract = new window.web3.eth.Contract(
            contractJSON.abi,
            address
        );

        console.log("✔ Contract Loaded @", address);

    } catch (e) {
        console.error("Contract load error:", e);
        alert("❌ Failed to load contract. Check build folder.");
    }
}

/************************************************************
 3. Initialize App
*************************************************************/
async function loadApp() {
    await loadWeb3();
    accounts = await window.ethereum.request({ method: "eth_accounts" });
    await loadContract();
}

loadApp();

/************************************************************
 4. IPFS Upload (Pinata)
*************************************************************/
async function uploadToIPFS(file) {
    const pinataApiKey = "ENTER_PINATA_KEY";
    const pinataSecret = "ENTER_PINATA_SECRET";

    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
        method: "POST",
        headers: {
            "pinata_api_key": pinataApiKey,
            "pinata_secret_api_key": pinataSecret
        },
        body: formData
    });

    const data = await res.json();
    console.log("📁 IPFS CID:", data.IpfsHash);
    return data.IpfsHash;
}

/************************************************************
 5. SHA-256 Proof
*************************************************************/
async function getSHA256(file) {
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = async e => {
            const hash = await crypto.subtle.digest(
                "SHA-256",
                new TextEncoder().encode(e.target.result)
            );
            resolve([...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join(""));
        };
        reader.readAsText(file);
    });
}

/************************************************************
 6. AES Encryption
*************************************************************/
function encryptAES(text) {
    return CryptoJS.AES.encrypt(text, "LandRegSecretKey").toString();
}

/************************************************************
 7. REGISTER PROPERTY
*************************************************************/
async function registerProperty() {

    if (!contract) {
        alert("❌ Contract not loaded yet.");
        return;
    }

    document.getElementById("loading").style.display = "block";

    try {
        const pid = pid.value;
        const district = district.value;
        const taluk = taluk.value;
        const village = village.value;
        const owner = owner.value;
        const file = doc.files[0];

        // 1. Upload file
        const ipfsHash = await uploadToIPFS(file);

        // 2. SHA-256 proof
        const proof = await getSHA256(file);

        // 3. AES encryption
        const encHash = encryptAES(proof);

        // 4. Call contract
        await contract.methods
            .registerProperty(pid, district, taluk, village, owner, ipfsHash, proof, encHash)
            .send({ from: accounts[0] });

        registerMsg.innerHTML = `<div class="success">✔ Registered Successfully!</div>`;

    } catch (e) {
        registerMsg.innerHTML = `<div class="error">❌ ${e.message}</div>`;
        console.error("Register Error:", e);
    }

    document.getElementById("loading").style.display = "none";
}

/************************************************************
 8. SEARCH PROPERTY
*************************************************************/
async function searchProperty() {

    if (!contract) {
        alert("❌ Contract not loaded yet.");
        return;
    }

    const pid = pidSearch.value;
    result.innerHTML = "Loading...";

    try {
        const ids = await contract.methods.getHistory(pid).call();
        if (ids.length == 0) {
            result.innerHTML = `<div class="error">❌ No Records Found</div>`;
            return;
        }

        result.innerHTML = "";

        for (let id of ids) {
            let b = await contract.methods.getBlock(id).call();

            result.innerHTML += `
                <div class="block">
                    <h3>Block ${id}</h3>
                    <p><b>Location:</b> ${b[1]}</p>
                    <p><b>Owner:</b> ${b[2]}</p>
                    <p><b>Document:</b> <a target="_blank" href="https://gateway.pinata.cloud/ipfs/${b[3]}">Open</a></p>
                </div>
            `;
        }

    } catch (e) {
        result.innerHTML = `<div class="error">❌ ${e.message}</div>`;
    }
}
