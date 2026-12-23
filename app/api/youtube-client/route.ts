export const dynamic="force-dynamic"
export function GET(){
 const id=process.env.GOOGLE_CLIENT_ID||""
 return Response.json({id:/^[\w.-]+\.apps\.googleusercontent\.com$/.test(id)?id:""})
}
