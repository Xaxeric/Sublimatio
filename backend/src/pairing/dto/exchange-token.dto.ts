// The token exchange takes no body: code is in the path, UA and IP come from
// the request. This empty marker class exists so the global ValidationPipe
// (forbidNonWhitelisted) still rejects unexpected body fields.
export class ExchangeTokenDto {}
