

const API_CONFIG = {
  DOMAIN: "https://learn.reboot01.com",
  SIGNIN_URL: "https://learn.reboot01.com/api/auth/signin",
  GRAPHQL_URL: "https://learn.reboot01.com/api/graphql-engine/v1/graphql",
};


async function graphqlRequest(query, variables = {}) {
  const jwt = localStorage.getItem("jwt");

  const response = await fetch("https://learn.reboot01.com/api/graphql-engine/v1/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt}`,
    },
    body: JSON.stringify({
      query,
      variables,
    }),
  });

  if (!response.ok) {
    throw new Error("GraphQL request failed");
  }

  const result = await response.json();

  if (result.errors) {
    console.error(result.errors);
    throw new Error("GraphQL returned errors");
  }

  return result.data;
}


