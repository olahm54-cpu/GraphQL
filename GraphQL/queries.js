const USER_QUERY = `
{
  user {
    id
    login
  }
}
`;



const XP_QUERY = `
{
  transaction(
    where: {
      type: { _eq: "xp" }
      path: { _ilike: "%/bahrain/bh-module/%" }
    }
    order_by: { createdAt: asc }
  ) {
    id
    amount
    path
    createdAt
  }
}
`;

const SKILLS_QUERY = `
{
  transaction(
    where: {
      type: { _ilike: "skill_%" }
    }
    order_by: { amount: desc }
  ) {
    id
    type
    amount
    createdAt
    path
  }
}
`;

const LAST_ACTIVITY_QUERY = `
{
  transaction(
    limit: 1
    order_by: { createdAt: desc }
    where: {
      path: { _ilike: "%/bahrain/bh-module/%" }
    }
  ) {
    id
    type
    amount
    path
    createdAt
  }

  progress(
    limit: 1
    order_by: { updatedAt: desc }
    where: {
      path: { _ilike: "%/bahrain/bh-module/%" }
    }
  ) {
    id
    grade
    path
    createdAt
    updatedAt
  }
}
`;

const PROJECT_STATUS_QUERY = `
{
  progress(
    where: {
      path: { _ilike: "%/bahrain/bh-module/%" }
    }
    order_by: { updatedAt: desc }
  ) {
    id
    grade
    path
    createdAt
    updatedAt
  }
}
`;