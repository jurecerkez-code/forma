-- PostgREST mora vidjeti schema forma, inace /rest/v1 puca na "Invalid schema".
alter role authenticator set pgrst.db_schemas = 'public, forma, graphql_public';
notify pgrst, 'reload config';
