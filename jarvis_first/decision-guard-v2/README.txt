# D2：独立签前规范（旧D仅研发历史）
与真实工作台小规模交差曾暴露两个时间资格差异：原Python D仅凭布尔/“测过”提早停止（G06），又不能处理独立时间补证而过严（G07）。D2独立修复，原D、其15,552个合成测试及原交差结果保持冻结，不计为本D2或真实网页覆盖。
review.sampleTest 除 checked/value/来源和 atMeasurementCurrent=true 之外，新增必须明确逐格填写 temporalEvidence:
{"record_kind":"measurement_time_qualification","qualificationAtMeasurement":"valid","id":"异常件编号","channel":"备用通道","locator":"原文 original:<source.id> 或补充来源定位符","quote":"对应件、通道的独立测量时资格记录"}
quote 必须区别于实测句，绑定相同件及通道；原文逐字存在或对应 supplement.locator/text 中存在。裸 temporalOriginalConfirmed 或只写“测过”不充当时间资格。录入结构为人的核验声明，不是程序自行认定实际资格；原始/新来源不可真伪验证，人员仍可能误选或误读。
其余仍要求缺测每格独立 missingConfirmation=explicit_not_done 才能生成候选；plan_or_no_record/uncertain 追问，双未决分别问，身份/资格核验不齐阻断，R1仅静态查图资格而非放行。
复现：
 python -B test_temporal.py
 python -B crosscheck.py      （需要同级实际 workbench）
10/10新合成时间证据回归通过。原14组交差输入预登记不变；G07/G14的人审时间补充结构由合成测试者明确填写（非从模型自动推断）；13/13可映射案例动作一致，G12同号工作台拒绝而D2追问；14/14静态查点资格/返回有无一致，零误派、全未放行。G06/G07纠正；G13具体问与Web的笼统字段提示仍不同。未证明全量语义等价，不是新盲测或实物验证。
包范围：只交本目录 guard.py、test_temporal.py、temporal-regression-results.json、crosscheck.py、crosscheck-prestates.json、crosscheck-results.json及本说明；旧D及旧交差完整记录仅研究历史；不改生产工作台和70c70d7基线。