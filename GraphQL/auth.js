function saveToken(token) {
  localStorage.setItem("jwt", token);
}
function getToken() {
  return localStorage.getItem("jwt");
}

function removeToken() {
  localStorage.removeItem("jwt");
}

function getTokenPreview(token) {
  if (!token) return "";
  return `${token.slice(0, 24)}...${token.slice(-12)}`;
}


async function login(identifier, password) {
  const credentials = btoa(`${identifier}:${password}`);

  const response = await fetch(API_CONFIG.SIGNIN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
    },
  });

  if (!response.ok) {
    throw new Error("Invalid username/email or password");
  }

  let token = await response.text();

  // This removes the extra quotes if they exist.
  token = token.replace(/^"|"$/g, "");

  saveToken(token);
  return token;
}