import {beforeEach,describe,it,expect,vi} from "vitest";
import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import {PlayerRecommendations} from "./PlayerRecommendations";
beforeEach(()=>vi.unstubAllGlobals());
describe("recommendation modes and actual result states",()=>{
 it.each(["en","bn"] as const)("renders manual/AI modes and profile links in %s",async locale=>{
  const fetch=vi.fn().mockResolvedValue(Response.json({candidateCount:1,players:[{username:"synthetic_local",displayName:"Synthetic local UI test",skillLevel:"intermediate",preferredDistrict:"Dhaka",score:73,skillGap:1,availabilityOverlap:.5}]}));vi.stubGlobal("fetch",fetch);
  render(<PlayerRecommendations locale={locale} manual={<p>Manual content</p>}/>);expect(screen.getByText("Manual content")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button",{name:locale==="en"?"AI Recommendation":"এআই সুপারিশ"}));
  fireEvent.click(screen.getByRole("button",{name:locale==="en"?"Find recommended Players":"সুপারিশকৃত খেলোয়াড় খুঁজুন"}));
  const link=await screen.findByRole("link",{name:locale==="en"?"View profile":"প্রোফাইল দেখুন"});expect(link).toHaveAttribute("href",`/${locale}/players/synthetic_local?sport=football`);expect(screen.getByText("73/100")).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith("/api/ai/recommendations",expect.objectContaining({method:"POST",body:JSON.stringify({sport:"football",position:"",skill:"",district:"",style:""})}));
 });
 it("shows loading and honest missing-service errors without examples",async()=>{
  let resolve!:(r:Response)=>void;vi.stubGlobal("fetch",vi.fn(()=>new Promise<Response>(r=>{resolve=r;})));
  render(<PlayerRecommendations locale="en" manual={null}/>);fireEvent.click(screen.getByRole("button",{name:"AI Recommendation"}));fireEvent.click(screen.getByRole("button",{name:"Find recommended Players"}));expect(screen.getByRole("button",{name:"Comparing eligible Players…"})).toBeDisabled();
  resolve(Response.json({error:"setup_required"},{status:503}));await waitFor(()=>expect(screen.getByRole("alert")).toHaveTextContent("awaiting staging activation"));expect(screen.queryByRole("list")).not.toBeInTheDocument();
 });
 it("shows a genuine empty result",async()=>{
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json({players:[],candidateCount:0})));
  render(<PlayerRecommendations locale="en" manual={null}/>);fireEvent.click(screen.getByRole("button",{name:"AI Recommendation"}));fireEvent.click(screen.getByRole("button",{name:"Find recommended Players"}));expect(await screen.findByRole("status")).toHaveTextContent("No eligible Players");
 });
 it.each(["en","bn"] as const)("renders ten ranked results without truncating to five in %s",async locale=>{
  const players=Array.from({length:10},(_,i)=>({username:`player_${i}`,displayName:`Player ${i}`,skillLevel:"intermediate",preferredDistrict:"Dhaka",score:90-i,skillGap:1,availabilityOverlap:.5}));
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json({candidateCount:40,players})));
  render(<PlayerRecommendations locale={locale} manual={null}/>);
  fireEvent.click(screen.getByRole("button",{name:locale==="en"?"AI Recommendation":/এআই/}));
  fireEvent.click(screen.getByRole("button",{name:locale==="en"?"Find recommended Players":/সুপারিশকৃত/}));
  expect(await screen.findAllByRole("link",{name:locale==="en"?"View profile":/প্রোফাইল/})).toHaveLength(10);
  expect(screen.getByRole("heading",{level:2,name:locale==="en"?"Top 10 recommended Players":/সেরা/})).toBeInTheDocument();
  expect(screen.getByText("90/100")).toBeInTheDocument();expect(screen.getByText("81/100")).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/synthetic|demo|fake|sample|mock|dummy/i);
 });
});

describe("recommendation card ratings",()=>{
 it.each(["en","bn"] as const)("shows each recommended Player's own rating and count in %s",async locale=>{
  const base={skillLevel:"intermediate",preferredDistrict:"Dhaka",score:70,skillGap:1,availabilityOverlap:.5};
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json({candidateCount:3,players:[{...base,username:"a_player",displayName:"A Player",ratingAverage:4.8,ratingCount:12},{...base,username:"b_player",displayName:"B Player",ratingAverage:4.5,ratingCount:6},{...base,username:"c_player",displayName:"C Player",ratingAverage:null,ratingCount:null}]})));
  render(<PlayerRecommendations locale={locale} manual={<p>Manual</p>}/>);
  fireEvent.click(screen.getByRole("button",{name:locale==="en"?"AI Recommendation":"এআই সুপারিশ"}));
  fireEvent.click(screen.getByRole("button",{name:locale==="en"?"Find recommended Players":/সুপারিশকৃত/}));
  await screen.findByText("A Player");
  const ratings=screen.getAllByTestId("recommendation-rating").map(node=>node.textContent);
  expect(ratings.slice(0,2)).toEqual(["★ 4.8 (12)","★ 4.5 (6)"]);
  expect(ratings[2]).toBe(locale==="en"?"Rating unavailable":"রেটিং পাওয়া যায়নি");
 });
});
