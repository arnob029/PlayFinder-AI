import {beforeEach,describe,expect,it,vi} from "vitest";
import {updateAvatar} from "@/lib/auth/avatar-actions";
import {AVATAR_MAX_BYTES,avatarExtension,isOwnedAvatar} from "@/lib/auth/avatar-validation";
import {getAvatarUrls} from "@/lib/auth/avatars";

const {connect,session,rpc,upload,remove,signed,storage}=vi.hoisted(()=>({connect:vi.fn(),session:vi.fn(),rpc:vi.fn(),upload:vi.fn(),remove:vi.fn(),signed:vi.fn(),storage:vi.fn()}));
vi.mock("@/lib/supabase/server",()=>({createSupabaseServerClient:connect}));
vi.mock("@/lib/auth/account-session",()=>({readAccountSession:session}));
vi.mock("next/cache",()=>({revalidatePath:vi.fn()}));
const id="f1000000-0000-4000-8000-000000000004";
const old=`${id}/f2000000-0000-4000-8000-000000000001.png`;
function form(operation="upload",type="image/png",bytes=new Uint8Array([137,80,78,71,13,10,26,10])){
 const value=new FormData();value.set("operation",operation);
 const file=new File([bytes],"synthetic.png",{type});
 Object.defineProperty(file,"arrayBuffer",{value:async()=>bytes.buffer});value.set("image",file);return value;
}
beforeEach(()=>{
 vi.resetAllMocks();connect.mockResolvedValue({rpc,storage:{from:storage}});
 session.mockResolvedValue({isAuthenticated:true,userId:id,role:"player",isMockSession:false});
 storage.mockReturnValue({upload,remove,createSignedUrl:signed});upload.mockResolvedValue({error:null});remove.mockResolvedValue({error:null});
 rpc.mockImplementation(async(name)=>name==="get_my_avatar"?{data:old,error:null}:{data:true,error:null});
});
describe("private avatar actions",()=>{
 it("validates formats, signatures, size and owned opaque paths",()=>{
  expect(avatarExtension("image/png",new Uint8Array([137,80,78,71,13,10,26,10]))).toBe("png");
  expect(avatarExtension("image/jpeg",new Uint8Array([255,216,255]))).toBe("jpg");
  expect(avatarExtension("image/svg+xml",new Uint8Array([60,115,118,103]))).toBeNull();
  expect(avatarExtension("image/png",new Uint8Array(AVATAR_MAX_BYTES+1))).toBeNull();
  expect(isOwnedAvatar(old,id)).toBe(true);
  expect(isOwnedAvatar(`${id}/../other.png`,id)).toBe(false);
  expect(isOwnedAvatar(old,"f1000000-0000-4000-8000-000000000005")).toBe(false);
 });
 it("saves an uploaded object before unlinking the previous owned object",async()=>{
  expect(await updateAvatar("idle",form())).toBe("saved");
  expect(upload).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`^${id}/[0-9a-f-]{36}\\.png$`)),expect.any(Uint8Array),{contentType:"image/png",upsert:false});
  expect(rpc).toHaveBeenLastCalledWith("set_my_avatar",{p_path:upload.mock.calls[0][0],p_expected:old});
  expect(remove).toHaveBeenCalledWith([old]);
  expect(rpc.mock.invocationCallOrder.at(-1)).toBeLessThan(remove.mock.invocationCallOrder[0]);
 });
 it("cleans only the new orphan after a concurrent profile update",async()=>{
  rpc.mockResolvedValueOnce({data:old,error:null}).mockResolvedValueOnce({data:false,error:null});
  expect(await updateAvatar("idle",form())).toBe("conflict");
  expect(remove).toHaveBeenCalledExactlyOnceWith([upload.mock.calls[0][0]]);
  expect(remove).not.toHaveBeenCalledWith([old]);
 });
 it("clears the database reference before deleting an existing private file",async()=>{
  expect(await updateAvatar("idle",form("delete"))).toBe("saved");
  expect(upload).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenLastCalledWith("set_my_avatar",{p_path:null,p_expected:old});
  expect(remove).toHaveBeenCalledWith([old]);
 });
 it("never deletes unmanaged URLs and reports cleanup failure honestly",async()=>{
  rpc.mockResolvedValueOnce({data:"https://example.test/legacy.png",error:null}).mockResolvedValueOnce({data:true,error:null});
  expect(await updateAvatar("idle",form("delete"))).toBe("saved");expect(remove).not.toHaveBeenCalled();
  remove.mockResolvedValue({error:{message:"Synthetic failure"}});
  expect(await updateAvatar("idle",form())).toBe("cleanupPending");
 });
 it("denies guests, missing migrations and spoofed file signatures",async()=>{
  session.mockResolvedValueOnce({isAuthenticated:false});
  expect(await updateAvatar("idle",form())).toBe("denied");expect(rpc).not.toHaveBeenCalled();
  rpc.mockResolvedValueOnce({data:null,error:{code:"PGRST202"}});
  expect(await updateAvatar("idle",form())).toBe("configuration");
  expect(await updateAvatar("idle",form("upload","image/png",new Uint8Array([1,2,3])))).toBe("invalid");
  expect(upload).not.toHaveBeenCalled();
 });
 it("signs only scoped, valid returned paths with a bounded lifetime",async()=>{
  rpc.mockResolvedValue({error:null,data:[{username:"synthetic_player",path:old},{username:"unrequested",path:old},{username:"synthetic_player",path:"../private"}]});
  signed.mockResolvedValue({error:null,data:{signedUrl:"https://storage.example.test/synthetic-signed-avatar"}});
  const urls=await getAvatarUrls(["synthetic_player"]);
  expect(signed).toHaveBeenCalledExactlyOnceWith(old,300);
  expect(urls.get("synthetic_player")).toContain("synthetic-signed-avatar");expect(urls.has("unrequested")).toBe(false);
 });
});
