import {beforeEach,describe,expect,it,vi} from "vitest";
import {submitContactRequest} from "@/app/[locale]/contact-actions";
import {manageContactStatus,manageAccountNotification,saveOwnerProfile} from "@/lib/auth/management-actions";
const {connect,rpc,session}=vi.hoisted(()=>({connect:vi.fn(),rpc:vi.fn(),session:vi.fn()}));
vi.mock("@/lib/supabase/server",()=>({createSupabaseServerClient:connect}));
vi.mock("@/lib/auth/account-session",()=>({readAccountSession:session}));
vi.mock("@/lib/auth/admin-operations",()=>({applyAdminOperation:vi.fn()}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
const id="f1000000-0000-4000-8000-000000000001";
function form(fields:Record<string,string>={}){const f=new FormData();Object.entries(fields).forEach(([key,value])=>f.set(key,value));return f;}
const contact={name:"Synthetic guest",email:"guest@example.test",type:"guest",subject:"Synthetic subject",phone:"+880 123456789",message:"Synthetic acceptance message"};
beforeEach(()=>{vi.resetAllMocks();connect.mockResolvedValue({rpc});rpc.mockResolvedValue({error:null,data:true});session.mockResolvedValue({isAuthenticated:true,role:"super_admin"});});
describe("contact persistence and role-scoped management",()=>{
 it("saves a guest message with subject and phone through the actual RPC contract",async()=>{
  expect(await submitContactRequest(form(contact))).toBe(true);
  expect(rpc).toHaveBeenCalledWith("submit_contact_request_v2",expect.objectContaining({p_subject:contact.subject,p_phone:contact.phone,p_message:contact.message}));
 });
 it("preserves subject and phone through the installed legacy contract only when the new RPC is missing",async()=>{
  rpc.mockResolvedValueOnce({error:{code:"PGRST202"}});
  expect(await submitContactRequest(form(contact))).toBe(true);
  expect(rpc).toHaveBeenLastCalledWith("submit_contact_request",expect.objectContaining({p_message:`Subject: ${contact.subject}\n\nPhone: ${contact.phone}\n\n${contact.message}`}));
 });
 it("reports persistence and rate-limit failures without retrying another contract",async()=>{
  rpc.mockResolvedValue({error:{code:"P0001"}});
  expect(await submitContactRequest(form(contact))).toBe(false);expect(rpc).toHaveBeenCalledTimes(1);
 });
 it("rejects invalid fields, honeypots and oversized fallback messages",async()=>{
  const invalid:Record<string,string>[]=[{email:"invalid"},{phone:"javascript:bad"},{website:"spam"},{subject:""}];
  for(const bad of invalid)expect(await submitContactRequest(form({...contact,...bad}))).toBe(false);
  expect(rpc).not.toHaveBeenCalled();
  rpc.mockResolvedValueOnce({error:{code:"42883"}});
  expect(await submitContactRequest(form({...contact,message:"a".repeat(2990)}))).toBe(false);expect(rpc).toHaveBeenCalledTimes(1);
 });
 it("denies ordinary accounts access to Admin contact status changes",async()=>{
  for(const role of ["guest","player","owner"]){session.mockResolvedValue({isAuthenticated:role!=="guest",role});expect(await manageContactStatus("idle",form({id,status:"Read"}))).toBe("error");}
  expect(rpc).not.toHaveBeenCalled();
 });
 it("saves Admin contact status only after the backend confirms the mutation",async()=>{
  expect(await manageContactStatus("idle",form({id,status:"Read"}))).toBe("saved");
  expect(rpc).toHaveBeenCalledWith("set_contact_request_status",{p_id:id,p_status:"Read"});
  rpc.mockResolvedValue({data:false,error:null});expect(await manageContactStatus("idle",form({id,status:"Closed"}))).toBe("error");
 });
 it("uses recipient-scoped notification mutation and respects a denied result",async()=>{
  rpc.mockResolvedValue({data:false,error:null});expect(await manageAccountNotification("idle",form({id}))).toBe("error");
  expect(rpc).toHaveBeenCalledWith("mark_my_account_notification",{p_id:id});
 });
 it("requires the Owner role before saving business data",async()=>{
  const f=form({businessName:"Synthetic business"});
  expect(await saveOwnerProfile("idle",f)).toBe("error");expect(rpc).not.toHaveBeenCalled();
  session.mockResolvedValue({isAuthenticated:true,role:"owner"});expect(await saveOwnerProfile("idle",f)).toBe("saved");
  expect(rpc).toHaveBeenCalledWith("save_my_owner_profile",{p_name:"Synthetic business",p_phone:null,p_email:null});
 });
});
