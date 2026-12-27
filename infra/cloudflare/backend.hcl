# Where the state lives: put in the name of your bucket and the id of the SECOND
# Cloudflare account (DEPLOY.md step 13, item 6). No key goes into this file:
# they come from AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.
bucket    = "yourapp-tfstate"
endpoints = { s3 = "https://SECOND_ACCOUNT_ID.r2.cloudflarestorage.com" }
